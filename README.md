# Hum2Edit — DLMusic Final Project

Hum2Edit is a browser-based MIDI editing prototype built with React, TypeScript, and Vite. A local FastAPI backend uses Dynamic HumTrans to transcribe humming into MIDI.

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

## 4. Start the backend server

In the first terminal, from the repository root:

```bash
source backend/.venv/bin/activate
export HUMTRANS_MODEL=harmonic_cqt
export HUMTRANS_SOURCE="$PWD/backend/vendor/humming_transcription"
export HUMTRANS_CHECKPOINT="$HUMTRANS_SOURCE/harmonic_cqt.pt"
python -m uvicorn server:app --app-dir backend --host 127.0.0.1 --port 8000
```

If you store the checkpoint elsewhere, replace the `HUMTRANS_CHECKPOINT` value above with its absolute path. Keep this terminal running.

Check model readiness from another terminal:

```bash
curl http://127.0.0.1:8000/health
```

The response should contain `"ready": true`. If it contains `"ready": false`, read `detail` for the cause, check the submodule, checkpoint path, and Python dependencies, then restart the backend. An HTTP response alone does not mean the model is ready. Transcription requests return an error when the model is unavailable; they do not automatically fall back to mock transcription.

## 5. Start the frontend server

In a second terminal, from the repository root:

```bash
cd app
VITE_HUMTRANS_MODE=remote npm run dev
```

Open the URL printed by Vite, usually http://localhost:5173. The Vite development server forwards `/api` and `/health` requests to the backend at `http://127.0.0.1:8000`.

Both terminals must stay running. Press `Ctrl+C` in each terminal to stop its server.

For a frontend-only demo without the backend or checkpoint:

```bash
cd app
VITE_HUMTRANS_MODE=mock npm run dev
```

Without `VITE_HUMTRANS_MODE=remote`, the frontend defaults to mock transcription. Restart Vite after changing this setting. The API proxy applies to the development server; a production deployment needs its own API routing.

## Using the prototype

Upload a MIDI file or load the built-in example. Drag across the bar ruler to select a region, then record or upload humming. You can also upload an already transcribed melody MIDI. Audio uploads are limited to 25 MB and 60 seconds; backend temporary files are deleted after processing.

Humming transcription uses the real model in remote mode. The subsequent edit operation is still a mock: it raises non-drum notes in the selected region by two semitones. Humming-based generation and time alignment are not integrated yet.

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
