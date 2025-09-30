#!/usr/bin/env python
import os
import sys
import subprocess
import argparse
import re
import math
import shutil
import csv
import io

def run_ffmpeg(command_list):
    """Run an ffmpeg/ffprobe command and return stdout (or exit on error)."""
    try:
        result = subprocess.run(command_list, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
        return result.stdout
    except subprocess.CalledProcessError as e:
        print("Error running command:")
        print(" ".join(command_list))
        print("\nStandard Error Output:")
        print(e.stderr)
        print("\nStandard Output:")
        print(e.stdout if e.stdout else "No stdout output")
        sys.exit(1)

def get_video_info(input_file):
    """Get detailed video information using ffprobe."""
    ffprobe_cmd = [
        "ffprobe",
        "-v", "error",
        "-show_entries", "format=duration:stream=codec_type,codec_name",
        "-of", "json",
        input_file
    ]
    try:
        result = subprocess.run(ffprobe_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
        print("\nVideo Information:")
        print(result.stdout)
        return result.stdout
    except subprocess.CalledProcessError as e:
        print("Error getting video information:")
        print(e.stderr)
        return None

def timecode_to_seconds(tc, fps=23.976):
    """
    Convert a timecode string (e.g., "00:01:23:15") to seconds.
    Assumes timecode is in HH:MM:SS:FF format.
    Default fps set to 18 for Super 8 footage.
    """
    if ":" in tc:
        parts = tc.split(":")
        if len(parts) != 4:
            raise ValueError("Unexpected timecode format: " + tc)
        hh, mm, ss, ff = parts
        return int(hh)*3600 + int(mm)*60 + int(ss) + int(ff)/fps
    else:
        # If the time is already a float string, return as float
        return float(tc)

def main():
    parser = argparse.ArgumentParser(description="Split a video into segments based on marker CSV file using ffmpeg without re-encoding. Optimized for Super 8 footage.")
    parser.add_argument("InputFile", help="Full path to the input video file (.mov expected)")
    parser.add_argument("Prefix", nargs="?", default=None, help="Prefix for output clips and folder (default: same as input base name)")
    parser.add_argument("--fps", type=float, default=18, help="Frame rate to use when converting timecode to seconds (default: 18 for Super 8)")
    parser.add_argument("--verbose", action="store_true", help="Enable verbose output")
    args = parser.parse_args()

    input_file = args.InputFile
    fps = args.fps
    verbose = args.verbose

    # Determine prefix from input file if not provided
    base_name = os.path.splitext(os.path.basename(input_file))[0]
    prefix = args.Prefix if args.Prefix else base_name

    # Verify the input file exists
    if not os.path.exists(input_file):
        print(f"Error: Input file '{input_file}' does not exist.")
        sys.exit(1)
    
    file_size = os.path.getsize(input_file)
    print(f"Input file size: {file_size / (1024*1024):.2f} MB")

    # Check that ffmpeg and ffprobe are available
    if not shutil.which("ffmpeg"):
        print("Error: ffmpeg not found. Please install ffmpeg and add it to your PATH.")
        sys.exit(1)
    if not shutil.which("ffprobe"):
        print("Error: ffprobe not found. Please install ffmpeg (which includes ffprobe) and add it to your PATH.")
        sys.exit(1)

    # Print ffmpeg version
    try:
        version_output = subprocess.run(["ffmpeg", "-version"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        print("\nFFmpeg version information:")
        print(version_output.stdout.split('\n')[0])
    except subprocess.CalledProcessError as e:
        print("Warning: Could not get FFmpeg version")

    # Get detailed video information (duration, etc.)
    print("\nAnalyzing input video...")
    get_video_info(input_file)

    # Determine marker CSV file based on input file's base name (same folder)
    marker_file = os.path.join(os.path.dirname(os.path.abspath(input_file)), base_name + ".csv")
    if not os.path.exists(marker_file):
        print(f"Error: Marker CSV file '{marker_file}' not found.")
        sys.exit(1)

    print(f"\nReading markers from: {marker_file}")
    print(f"Using frame rate: {fps} fps")
    
    # Open marker file in binary mode, remove NUL bytes, decode, and use tab delimiter
    with open(marker_file, "rb") as f:
        data = f.read().replace(b'\x00', b'')
    data_str = data.decode("utf-8", errors="replace")
    csvfile = io.StringIO(data_str)
    reader = csv.DictReader(csvfile, delimiter="\t")
    print("CSV header keys:", reader.fieldnames)

    marker_times = []
    for row in reader:
        in_time_str = row.get("In")
        if in_time_str:
            try:
                time_in_seconds = timecode_to_seconds(in_time_str, fps)
                marker_times.append(time_in_seconds)
            except Exception as e:
                print(f"Error parsing timecode '{in_time_str}': {e}")
    
    marker_times = sorted(marker_times)
    if not marker_times:
        print("No markers found in the CSV; the entire video will be one segment.")
    else:
        print("\nDetected marker timestamps (in seconds):")
        for t in marker_times:
            print(f"  {t:.2f} s")

    # Get the total duration of the video using ffprobe
    ffprobe_cmd = [
        "ffprobe",
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        input_file
    ]
    duration_output = run_ffmpeg(ffprobe_cmd)
    try:
        duration = float(duration_output.strip())
    except ValueError:
        print("Error: Could not parse video duration.")
        sys.exit(1)
    duration = round(duration, 2)
    print(f"\nVideo duration: {duration} seconds")

    # Build segment boundaries: from 0 to first marker, between markers, and last marker to end
    segments = [0.0] + marker_times + [duration]
    print("\nSegment boundaries:", [f"{x:.2f}" for x in segments])

    # Create output folder in same directory as the input file, using the given prefix
    input_dir = os.path.dirname(os.path.abspath(input_file))
    output_dir = os.path.join(input_dir, prefix + "_segments")
    os.makedirs(output_dir, exist_ok=True)
    print("\nInput file:", input_file)
    print("Output folder:", output_dir)
    print("Using prefix:", prefix)

    # Loop over the segments and extract each one using stream copy (-c copy) with -ss before -i
    num_segments = len(segments) - 1
    print(f"\nExtracting {num_segments} segments without re-encoding...")
    for i in range(num_segments):
        start = segments[i]
        end = segments[i + 1]
        seg_duration = end - start
        segment_index = i + 1
        output_filename = f"{prefix}_S{segment_index}.mov"  # using .mov extension
        output_path = os.path.join(output_dir, output_filename)
        
        print(f"\nExtracting segment {segment_index}:")
        print(f"  Start time: {start:.2f} s")
        print(f"  Duration: {seg_duration:.2f} s")
        print(f"  Output: {output_path}")
        
        extract_cmd = [
            "ffmpeg",
            "-hide_banner",
            "-loglevel", "info" if verbose else "error",
            "-y",
            "-ss", str(start),        # placed before -i for keyframe-aligned seeking
            "-i", input_file,
            "-t", str(seg_duration),
            "-c", "copy",             # use stream copy to avoid re-encoding
            output_path
        ]
        
        print("Running command:", " ".join(extract_cmd))
        run_ffmpeg(extract_cmd)
        
        if os.path.exists(output_path):
            output_size = os.path.getsize(output_path)
            print(f"  Output file size: {output_size / (1024*1024):.2f} MB")
            if output_size == 0:
                print("  Warning: Output file is empty!")
        else:
            print("  Error: Output file was not created!")

    print("\nMarker-based splitting complete.")
    print("Output clips are located in:", output_dir)

if __name__ == "__main__":
    main()
