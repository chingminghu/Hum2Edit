# Hum2Edit — DLMusic Final Project

Hum2Edit is a browser-based MIDI editing prototype built with React, TypeScript, and Vite. A local FastAPI backend uses Dynamic HumTrans to transcribe humming into MIDI.

The modular application entry point is now `main.py` (`python -m hum2edit` also works).
It orchestrates dataset preparation, training, evaluation and MIDI infilling through replaceable interfaces.
The module boundaries follow the editing workflow: context construction, humming
transcription/alignment, shared conditional model, and MIDI merging. The model contract keeps the
original bidirectional masked Transformer with a separate humming encoder, cross-attention, and
four output streams on a 16th-note grid. Training uses a separate batch
builder for optional joint MIDI augmentation, melody extraction, simulated humming, and tokenization.
Training defaults to POP909 cross-entropy, with optional PR-derived style loss for both representations; see [style loss, audit and presets](docs/style_loss.md). Real humming remains available for
error-bank construction, evaluation, and inference; HumTrans samples do not enter optimizer training.
Concrete MIDI I/O, POP909 indexing, group splits, A/B/C sampling, both grid codecs, joint MIDI augmentation and continuous simulated humming are implemented.
See [the humming guide](docs/humming.md) for defaults, the fit.json interface and model-free batch inspection.
Download and prepare real data with the commands in [the POP909 data guide](docs/pop909_data.md).
PR four-stream and multitrack piano-roll tokenizers are implemented; see [representation rules](docs/representation.md).
Both PyTorch model branches use full-gap masked supervision, legal sequential generation, and full epoch-boundary checkpoints. PR augmentation preserves stream roles with token transposition. See [training commands and limitations](docs/modular_architecture.md#numerical-training-2026-12-19).
MIDI-only alignment, full-song local replacement and relaxed boundary integrity checks are implemented; see [MIDI inference commands](docs/modular_architecture.md#midi-only-local-replacement-2026-12-19).
Audio port integration and original-byte preservation in the browser remain pending; run `python main.py train --dry-run`
to inspect the workflow without model dependencies. The frontend can use the shared inference workflow
through `POST /api/generate` with `VITE_GENERATION_MODE=remote`; until adapters are configured this
returns an explicit HTTP 503. The V5A3 server described below provides a configured generation backend. See [the module contracts and commands](docs/modular_architecture.md).

**The repository does not include `harmonic_cqt.pt`.** Obtain the compatible checkpoint separately and place it at:

```text
backend/vendor/humming_transcription/harmonic_cqt.pt
```

The backend can start without the checkpoint, but humming transcription will be unavailable until the model loads successfully.

## Prerequisites

Install the following before setting up the project:

- Git, including submodule support.
- Python 3.11 (suggested), with `pip` and `venv`.
- Node.js 26 or newer, with npm (compatible with the locked frontend test dependencies).
- FFmpeg, available as `ffmpeg` on your `PATH`.
- A browser supporting MediaRecorder and AudioWorklet. Use localhost or HTTPS for microphone recording and audio playback.

For example, on Ubuntu/Debian, install the system tools with:

```bash
sudo apt update
sudo apt install git python3 python3-venv python3-pip ffmpeg
```

Install Node.js separately if it is not already available. Check your installation:

```bash
python3 --version
node --version
npm --version
ffmpeg -version
```

The commands below use Bash on Linux/macOS. Run them from the repository root unless a step explicitly changes directories.

## 1. Initialize the model source

After cloning this repository, initialize its submodule:

```bash
git submodule update --init --recursive
```

Alternatively, use `git clone --recurse-submodules <repository-url>` when cloning for the first time.

The model source lives in `backend/vendor/humming_transcription` and is pinned to commit `55cddcbba13b22e6e979ce9f4f6e43100130e137`.

## 2. Install dependencies

Create a Python virtual environment and install both the API and model dependencies:

```bash
python3 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r backend/requirements.txt -r backend/requirements-model.txt
python -m pip install -e ".[midi]"
```

The API dependencies include FastAPI, Uvicorn, and multipart upload support. Model dependencies include PyTorch, torchaudio, NumPy, librosa, pretty-midi, nnAudio, mir_eval, and tqdm. Use compatible PyTorch and torchaudio builds for your system. The backend uses CUDA when available and otherwise runs on CPU.

Install the frontend dependencies:

```bash
cd app
npm ci
cd ..
```

## 3. Add the model checkpoint

**`harmonic_cqt.pt` is not included in this repository or its submodule.** Obtain the project's separately trained HarmonicCQT checkpoint and copy it into the initialized submodule directory:

```bash
cp /path/to/harmonic_cqt.pt backend/vendor/humming_transcription/harmonic_cqt.pt
```

The expected layout is:

```text
backend/
├── server.py
├── humtrans.py
└── vendor/
    └── humming_transcription/
        ├── model.py
        ├── eval.py
        ├── wav_to_midi.py
        └── harmonic_cqt.pt    # Add this file manually
```

The checkpoint must match `HarmonicCQTConv2D(num_classes=90)` and contain a `model_state_dict`. The project's checkpoint was trained locally for three epochs; it is not an author-released checkpoint.

To keep the file elsewhere, set an absolute path in the terminal used to start the backend:

```bash
export HUMTRANS_CHECKPOINT="/absolute/path/to/harmonic_cqt.pt"
```

## 4. Start the frontend and integrated server (V5A3)

From the repository root, start the generation backend, humming transcription, and frontend together:

```bash
bash hum2edit/temp_v5a3/run.sh --host 0.0.0.0 --port 5173 --strictPort
```

Open http://localhost:5173 on the same machine. For microphone recording from another machine, use an HTTPS tunnel to the frontend. Keep the terminal running; press `Ctrl+C` to stop both services started by this script.

The script sources `env.sh`, starts the integrated backend at `http://127.0.0.1:8010`, waits for generation readiness, and starts Vite with `app/vite.temp-v5a3.config.ts`. This configuration forwards both `/api` and `/health` to port `8010` and enables real generation and transcription (`remote` mode). No separate backend on port `8000` is needed.

Before starting, check these requirements:

- `env.sh` expects Python at `backend/.venv/bin/python` and the project-local Node.js at `.tools/node-v26.14.0-linux-x64/bin/node`. If using a different Node installation, update the `node_bin` path in `env.sh`.
- The generation checkpoint must be available at `hum2edit/temp_v5a3/v5a3_cl_best.pt`, or set `V5A3_CHECKPOINT` to an absolute path before starting. Missing or incompatible generation weights prevent startup.
- Transcription uses the HumTrans source and checkpoint from step 3. To override them, export `HUMTRANS_MODEL`, `HUMTRANS_SOURCE`, and `HUMTRANS_CHECKPOINT` before starting. Missing transcription weights leave generation available, but transcription returns HTTP 503.

If port `5173` is occupied, stop the existing frontend or choose another port with `--port 5174`. `--strictPort` prevents Vite from silently choosing a different port. To change the backend port:

```bash
V5A3_PORT=8011 bash hum2edit/temp_v5a3/run.sh --host 0.0.0.0 --port 5173 --strictPort
```

Generation runs on CPU by default. Set `V5A3_DEVICE=cuda` before the command to use a GPU for generation. HumTrans independently uses CUDA when available.

Check readiness from another terminal:

```bash
curl http://127.0.0.1:8010/api/pipeline/status
curl http://127.0.0.1:8010/health
# Verify the frontend proxy as well:
curl http://127.0.0.1:5173/api/pipeline/status
```

The pipeline status should contain `"configured": true`, `"architecture": "V5A3"`, and `"chord_on": false`. `transcription_ready` reports whether humming transcription is available. In `/health`, `ready` checks transcription and `generation_ready` checks generation; read `detail` if transcription is unavailable. Replace the ports above if you changed them.

## 5. Start services separately (optional)

To adjust generation settings, start the integrated backend in the first terminal, from the repository root:

```bash
source env.sh
python -m hum2edit.temp_v5a3.server --port 8010 --device cpu --temperature 0.2 --rounds 10
```

In a second terminal, also starting from the repository root:

```bash
source env.sh
cd app
npm run dev -- --config vite.temp-v5a3.config.ts --host 0.0.0.0 --port 5173 --strictPort
```

If you change the backend port, export the same `V5A3_PORT` in both terminals. Use `--checkpoint /absolute/path/to/v5a3.pt` to select another generation checkpoint. See [the V5A3 guide](hum2edit/temp_v5a3/README.md) for more options.

Plain `npm run dev` uses the original Vite configuration, which proxies to port `8000`; it does not load the V5A3 configuration. For the original transcription-only backend, run:

```bash
source env.sh
python -m uvicorn server:app --app-dir backend --host 127.0.0.1 --port 8000
```

Then start `VITE_HUMTRANS_MODE=remote npm run dev` from `app` in another terminal. This path defaults to mock generation unless the original backend's generation adapters are configured.

For a frontend-only demo without either backend or checkpoints:

```bash
cd app
VITE_HUMTRANS_MODE=mock VITE_GENERATION_MODE=mock npm run dev
```

Restart Vite after changing its configuration or environment variables. These API proxies apply to the development server; a production deployment needs its own API routing.

## Using the prototype

Upload a MIDI file or load the built-in example. Drag across the bar ruler to select a region, then record or upload humming. You can also upload an already transcribed melody MIDI. Audio uploads are limited to 25 MB. Before transcription, use the waveform and start/end controls to trim uploaded or recorded audio, preview the retained range, or restore the full clip. Trimming runs locally in the browser; only the selected audio is sent for transcription (up to 60 seconds and 25 MB). Adjusting the range clears previous transcription and generated results. Backend temporary files are deleted after processing.

The humming melody must match the selected bar count. The browser calculates the exact duration from the source tempo map and selected bars (including time-signature changes), then crops recorded or uploaded audio to that fixed duration before transcription. Users can adjust the crop start and preview the exact WAV sent for transcription; windows extending past the recording are padded with silence to the selected duration before transcription; undecodable audio cannot be submitted. Transcribed MIDI retains the full selected duration, including rests, with boundary notes clipped. Uploaded melody MIDI must have the same bar count. Generation uses the original source and selected range without inserting or removing bars.

The integrated V5A3 startup above enables real humming transcription and generation. With the original Vite configuration, editing defaults to a mock that raises non-drum notes in the selected region by two semitones. Set `VITE_GENERATION_MODE=remote` to call the new generation API. The backend supports raw-file MIDI generation when its factory/checkpoint are configured. Unchanged parsed MIDI and selection resizing preserve complete MIDI event streams, including track roles and metadata. Other edits of the browser preview data can still flatten tracks; use the CLI or direct MIDI-file API for the verified generation workflow.

The editor supports MIDI format 0/1 with PPQ timing, tempo changes, and time signature changes. Export preserves notes, program changes, controllers, pitch bends, tempo, and time signatures, but omits lyrics and other metadata. Keep your original MIDI files. Editor state remains in browser memory and is cleared on refresh; remote transcription sends audio to the local backend.

Playback uses FluidSynth 2.4.6 and the GeneralUser GS 2.0.3 SoundFont, loading about 31 MB of sound data on first playback.

## Development checks

Frontend tests and production build:

```bash
cd app
npm test
npm run build
```

Backend tests, from the repository root:

```bash
source backend/.venv/bin/activate
python -m pytest -q backend/test_server.py
```

Backend tests use a substitute model to check the API and audio handling. They do not verify real checkpoint inference.

## Credits and licensing

Dynamic HumTrans model code is included as a Git submodule; review its applicable license before use or redistribution. Local training outputs in `HumTrans/runs/` and `backend/models/` are excluded from Git.

The GeneralUser GS SoundFont is by S. Christian Collins; see [its license](app/public/soundfonts/LICENSE.txt). The FluidSynth license is available [here](app/public/fluidsynth/LICENSE.fluidsynth.txt).
