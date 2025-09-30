# Super-8 Wedding Editing Workflow

This repo provides a fast workflow to edit digitized Super 8 wedding reels in Adobe Premiere Pro.  
It automates splitting long reel files into discrete clips and enables one-click cycling, swapping, and selection of shots via JSX scripts in Premiere.

---

## Contents

- [`split_by_scene.py`](split_by_scene.py) — Python script to split a reel `.mov` (using a matching CSV) into individual clips without re-encoding.  
- `jsx_scripts/` — Folder containing all ExtendScript (JSX) files for Premiere:  
  - [`cycleNextClip.jsx`](jsx_scripts/cycleNextClip.jsx) – Replace the selected clip with the next scene in sequence.  
  - [`cycleNextClipTrim.jsx`](jsx_scripts/cycleNextClipTrim.jsx) – Same as above, but trims to match the original in/out points.  
  - [`cyclePrevClip.jsx`](jsx_scripts/cyclePrevClip.jsx) – Replace the selected clip with the previous scene in sequence.  
  - [`cyclePrevClipTrim.jsx`](jsx_scripts/cyclePrevClipTrim.jsx) – Same as above, with timing preserved.  
  - [`jumpToClip.jsx`](jsx_scripts/jumpToClip.jsx) – Jump directly to a specific scene number.  
  - [`swapFootage.jsx`](jsx_scripts/swapFootage.jsx) – Swap a clip by series + scene number (useful for multi-reel projects).  
  - [`selectClip.jsx`](jsx_scripts/selectClip.jsx) – Select whichever clip is under the playhead.  
  - [`markUsedFootage.jsx`](jsx_scripts/markUsedFootage.jsx) – Mark clips already used in the sequence.

---

## Prerequisites

1. **FFmpeg** — [download here](https://ffmpeg.org/download.html) and ensure it’s in your system PATH.  
2. **Python 3.x** — required to run `split_by_scene.py`.  
3. **JSX Launcher** (or equivalent) — a free Premiere Pro extension to run `.jsx` scripts as panel buttons.  
   - Available on [Adobe Exchange](https://exchange.adobe.com/apps/cc/12096/jsx-launcher?utm_source=chatgpt.com).  
   - If you have a `.zxp` file, you can install it with [ZXPInstaller](https://zxpinstaller.com/?utm_source=chatgpt.com).  
   - In Premiere: `Window > Extensions > JSX Launcher` → point it to your `jsx_scripts/` folder.  

---

## Setup Instructions

1. **Place `split_by_scene.py` in the FFmpeg `bin/` folder**  
   This allows you to call the script from anywhere without needing to specify FFmpeg’s path.

2. **Install JSX Launcher**  
   Once installed, open it inside Premiere and add the scripts from your `jsx_scripts/` folder. Each script will appear as a button in the panel.

---

## Usage

### 1. Run Scene Edit Detection in Premiere

- Right-click your reel clip in the Project panel → **Scene Edit Detection**.  
- **Set the frame rate to 18fps** (standard for Super 8).  
- After detection:
  - Right-click a detected sub-clip → **New Sequence from Clip** → creates a sequence that matches the 18fps footage.  
  - Right-click each sub-clip → **Modify > Timecode** → reset to `00:00:00:00` so every clip starts clean.  
- Export the detected cut list as a `.csv`.  
- Place the `.csv` in the same folder as the `.mov` reel.  

💡 *Tips*:  
- Remove `.mov` from exported clip names to keep filenames clean.  
- Create bins for each reel (e.g. `E&S_01`, `E&S_02`) before importing.

---

### 2. Split the Reel Using Python + FFmpeg

Example command:

```bash
python split_by_scene.py "C:\Users\Billy\Desktop\Jobs\Ana\Katie and Scott\Assets\KS1.mov"
```

This will:  
- Read the matching CSV (`KS1.csv`) from the same folder.  
- Create a new folder `KS1_segments/`.  
- Output clips like `KS1_S01.mov`, `KS1_S02.mov`, etc.

**Script arguments:**

```python
parser = argparse.ArgumentParser(
    description="Split a video into segments based on marker CSV file using ffmpeg without re-encoding. Optimized for Super 8 footage."
)
parser.add_argument(
    "InputFile", help="Full path to the input video file (.mov expected)"
)
parser.add_argument(
    "Prefix", nargs="?", default=None,
    help="Prefix for output clips and folder (default: same as input base name)"
)
parser.add_argument(
    "--fps", type=float, default=18,
    help="Frame rate to use when converting timecode to seconds (default: 18 for Super 8)"
)
parser.add_argument(
    "--verbose", action="store_true", help="Enable verbose output"
)
```

- **InputFile**: path to your reel (`.mov`).  
- **Prefix**: optional name prefix for output clips/folder.  
- **--fps**: override assumed frame rate (default = 18).  
- **--verbose**: show detailed FFmpeg logging.

---

### 3. Import Clips into Premiere

- Import the generated `_segments` folder.  
- Organize into bins as needed (e.g., `Footage_01`).  

---

### 4. Use JSX Scripts to Enhance Your Workflow

Inside Premiere, use JSX Launcher to run the scripts:  

- **cycleNextClip / cyclePrevClip** — replace the selected clip with the next/previous scene.  
- **cycleNextClipTrim / cyclePrevClipTrim** — swap but preserve original timing.  
- **jumpToClip** — jump to a specific scene number.  
- **swapFootage** — swap clips across reels/series by number.  
- **selectClip** — auto-select the clip under the playhead.  
- **markUsedFootage** — flag clips already used in the timeline.

---

## Example Workflow

1. Run Scene Edit Detection in Premiere at 18fps.  
2. Export the CSV alongside the reel `.mov`.  
3. Run `split_by_scene.py` to cut clips into segments.  
4. Import the clips into Premiere.  
5. Organize into bins.  
6. Use JSX scripts inside Premiere to cycle, swap, and mark footage while editing.

---

## Why Use This Workflow?

- ⚡ **Speed** — automatically split reels into usable clips.  
- 🎬 **Flexibility** — swap takes or try alternates in seconds.  
- 🗂️ **Organization** — clean filenames and bins keep projects manageable.  

Originally built for **Super 8 wedding films**, but it applies to any long-form digitized reels or bulk footage.

---

## License

MIT License — free to use, adapt, and share.
