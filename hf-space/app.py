import base64
import io

import gradio as gr
import numpy as np
import spaces
import torch
from PIL import Image, ImageFilter, ImageOps
from scipy.ndimage import binary_fill_holes
from skimage.measure import label as connected_components
from skimage.morphology import (
    binary_closing,
    binary_erosion,
    binary_opening,
    disk,
    remove_small_objects,
)
from transformers import AutoModelForSemanticSegmentation, SegformerImageProcessor

MODEL_ID = "mattmdjaga/segformer_b2_clothes"
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

processor = SegformerImageProcessor.from_pretrained(MODEL_ID)
model = AutoModelForSemanticSegmentation.from_pretrained(MODEL_ID)
model.to(DEVICE)
model.eval()

# ATR label ids for mattmdjaga/segformer_b2_clothes:
# 0 Background, 1 Hat, 2 Hair, 3 Sunglasses, 4 Upper-clothes, 5 Skirt,
# 6 Pants, 7 Dress, 8 Belt, 9 Left-shoe, 10 Right-shoe, 11 Face,
# 12 Left-leg, 13 Right-leg, 14 Left-arm, 15 Right-arm, 16 Bag, 17 Scarf
CATEGORY_LABELS = {
    "top": [4],
    "bottom": [5, 6],
    "one_piece": [7],
    "shoes": [9, 10],
    "accessory": [1, 3, 8, 16, 17],
}

# Canonical transparent frame per category. Padding only: garment pixels are
# never stretched, but every piece leaves the Space with a consistent aspect
# ratio so it stacks predictably in the outfit preview.
CATEGORY_CANVAS_ASPECT = {
    "top": 1.0,
    "bottom": 0.66,
    "one_piece": 0.56,
    "shoes": 1.3,
    "accessory": 0.72,
}

MAX_OUTPUT_SIDE = 768


def to_base64_png(image: Image.Image) -> str:
    buffer = io.BytesIO()
    image.save(buffer, format="PNG", optimize=True)
    return base64.b64encode(buffer.getvalue()).decode("utf-8")


def clean_alpha(score: np.ndarray, category: str):
    height, width = score.shape
    mask = score >= 0.5
    if not mask.any():
        return None

    radius = max(1, min(height, width) // 512)
    mask = binary_closing(mask, disk(radius))
    mask = binary_fill_holes(mask)
    mask = binary_opening(mask, disk(1))
    if not mask.any():
        return None

    min_area = max(12, int(height * width * 0.0002))
    mask = remove_small_objects(mask, min_size=min_area)
    if not mask.any():
        return None

    # Keep every meaningful connected component. In particular, shoes are
    # returned as a pair (left + right), never only the largest shoe.
    components = connected_components(mask, connectivity=2)
    areas = np.bincount(components.ravel())
    areas[0] = 0
    largest = int(areas.max()) if areas.size else 0
    if largest == 0:
        return None

    min_ratio = 0.015 if category == "shoes" else 0.03
    min_component = max(min_area, int(largest * min_ratio))
    keep_ids = np.flatnonzero(areas >= min_component)
    if keep_ids.size:
        mask = np.isin(components, keep_ids)
    if not mask.any():
        return None

    # Shave one pixel before feathering so softened edges do not bleed the
    # original background into the cutout.
    if int(mask.sum()) > 2000:
        eroded = binary_erosion(mask, disk(1))
        if int(eroded.sum()) >= int(mask.sum()) * 0.5:
            mask = eroded

    alpha_image = Image.fromarray((mask.astype(np.uint8) * 255), mode="L")
    alpha_image = alpha_image.filter(ImageFilter.GaussianBlur(radius=1.1))
    return np.asarray(alpha_image, dtype=np.uint8)


def normalize_cutout(cutout: Image.Image, category: str) -> Image.Image:
    width, height = cutout.size
    longest = max(width, height)
    if longest > MAX_OUTPUT_SIDE:
        scale = MAX_OUTPUT_SIDE / longest
        cutout = cutout.resize(
            (max(1, round(width * scale)), max(1, round(height * scale))),
            Image.Resampling.LANCZOS,
        )
        width, height = cutout.size

    target_aspect = CATEGORY_CANVAS_ASPECT.get(category, 1.0)
    current_aspect = width / height
    if current_aspect > target_aspect:
        canvas_width = width
        canvas_height = max(height, round(width / target_aspect))
    else:
        canvas_height = height
        canvas_width = max(width, round(height * target_aspect))

    canvas = Image.new("RGBA", (canvas_width, canvas_height), (0, 0, 0, 0))
    canvas.paste(cutout, ((canvas_width - width) // 2, (canvas_height - height) // 2))
    return canvas


@spaces.GPU(duration=60)
def segment_clothing(image):
    if image is None:
        return []

    image = ImageOps.exif_transpose(image)

    if image.mode != "RGB":
        image = image.convert("RGB")

    if max(image.size) > 1280:
        image.thumbnail((1280, 1280), Image.Resampling.LANCZOS)

    inputs = processor(images=image, return_tensors="pt")
    inputs = {key: value.to(DEVICE) for key, value in inputs.items()}

    with torch.no_grad():
        outputs = model(**inputs)

    logits = torch.nn.functional.interpolate(
        outputs.logits,
        size=image.size[::-1],
        mode="bilinear",
        align_corners=False,
    )
    probabilities = torch.softmax(logits, dim=1)[0].cpu().numpy()

    rgba = np.array(image.convert("RGBA"))
    results = []

    for category, label_ids in CATEGORY_LABELS.items():
        score = probabilities[label_ids].sum(axis=0)
        alpha = clean_alpha(score, category)
        if alpha is None:
            continue

        cutout = rgba.copy()
        cutout[..., 3] = alpha
        cutout[alpha == 0] = 0

        image_cutout = Image.fromarray(cutout, mode="RGBA")
        bbox = image_cutout.getbbox()
        if bbox is None:
            continue

        cropped = image_cutout.crop(bbox)
        normalized = normalize_cutout(cropped, category)
        results.append([category, to_base64_png(normalized)])

    return results


demo = gr.Interface(
    fn=segment_clothing,
    inputs=gr.Image(type="pil", label="Garment photo"),
    outputs=gr.JSON(label="Segmented garments"),
    api_name="segment",
    title="Blum Outfit Segmentation",
    description="Upload a garment photo to extract transparent, tightly cropped clothing PNGs.",
)

if __name__ == "__main__":
    demo.launch()
