---
title: Blum Outfit Segmentation
colorFrom: yellow
colorTo: gray
sdk: gradio
sdk_version: 4.19.2
python_version: "3.10"
app_file: app.py
pinned: false
---

# Blum Outfit Segmentation

Segments a garment photo with `mattmdjaga/segformer_b2_clothes`, crops each detected garment to a tight transparent PNG, and returns `[category, base64_png]` pairs through the `/segment` Gradio API endpoint. It is compatible with free ZeroGPU hardware via the `@spaces.GPU` decorator.

## Deploy

1. Create a public Gradio Space on Hugging Face and select free ZeroGPU hardware (or CPU basic if available).
2. Upload this folder's files (`app.py`, `requirements.txt`, this `README.md`).
3. Copy the Space ID (`username/space-name`) or URL into the backend's `HF_SPACE_URL` environment variable.
4. Also set `HF_TOKEN` in the backend to a Hugging Face read token. It improves ZeroGPU queue priority and is required if the Space is private.

The first request after the free Space sleeps can take up to ~30 seconds to cold-start.
