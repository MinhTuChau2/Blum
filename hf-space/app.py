import base64
import io

import gradio as gr
import numpy as np
import spaces
import torch
from PIL import Image, ImageOps
from transformers import AutoModelForSemanticSegmentation, SegformerImageProcessor

MODEL_ID = "mattmdjaga/segformer_b2_clothes"
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

processor = SegformerImageProcessor.from_pretrained(MODEL_ID)
model = AutoModelForSemanticSegmentation.from_pretrained(MODEL_ID)
model.to(DEVICE)
model.eval()

CATEGORY_LABELS = {
    "top": [4],
    "bottom": [5, 6],
    "one_piece": [7],
    "shoes": [9],
    "accessory": [18],
}


def to_base64_png(image: Image.Image) -> str:
    buffer = io.BytesIO()
    image.save(buffer, format="PNG", optimize=True)
    return base64.b64encode(buffer.getvalue()).decode("utf-8")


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
    predicted = logits.argmax(dim=1)[0].cpu().numpy()

    rgba = np.array(image.convert("RGBA"))
    results = []

    for category, label_ids in CATEGORY_LABELS.items():
        mask = np.isin(predicted, label_ids)
        if not mask.any():
            continue

        cutout = rgba.copy()
        cutout[..., 3] = np.where(mask, 255, 0)
        cutout[~mask] = 0

        cropped = Image.fromarray(cutout, mode="RGBA")
        bbox = cropped.getbbox()
        if bbox is None:
            continue

        cropped = cropped.crop(bbox)
        results.append([category, to_base64_png(cropped)])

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
