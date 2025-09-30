// NextSceneSwapper.jsx
function findAllProjectItems(rootItem, results) {
    for (var i = 0; i < rootItem.children.numItems; i++) {
        var child = rootItem.children[i];
        if (child.type === ProjectItemType.BIN) {
            findAllProjectItems(child, results);
        } else {
            results.push(child);
        }
    }
}

function extractSceneNumber(name) {
    var nameWithoutExt = name.replace(/\.(mp4|mov|avi|mxf|mp3|wav)$/i, '');
    var sceneMatch = nameWithoutExt.match(/(\d+)/g);
    if (sceneMatch) {
        var lastNumber = sceneMatch[sceneMatch.length - 1];
        var extension = name.slice(nameWithoutExt.length);
        
        return {
            numberStr: lastNumber,
            number: parseInt(lastNumber, 10),
            prefix: name.substring(0, name.lastIndexOf(lastNumber)),
            suffix: name.substring(name.lastIndexOf(lastNumber) + lastNumber.length)
        };
    }
    return null;
}

function padNumber(num, length) {
    var numStr = num.toString();
    var padding = "";
    for (var i = 0; i < length - numStr.length; i++) {
        padding += "0";
    }
    return padding + numStr;
}

/**
 * Helper: Finds the newly inserted clip, if insertClip() only returns a boolean.
 * We look for a clip whose start time is within 0.01s of the given insertion time.
 */
function findInsertedClip(track, insertionTime) {
    for (var i = 0; i < track.clips.numItems; i++) {
        var clipItem = track.clips[i];
        if (Math.abs(clipItem.start.seconds - insertionTime) < 0.01) {
            return clipItem;
        }
    }
    return null;
}

function findNextScene() {
    try {
        var sequence = app.project.activeSequence;
        if (!sequence) {
            alert("ERROR: No active sequence");
            return;
        }

        var selectedClips = sequence.getSelection();
        if (selectedClips.length === 0) {
            alert("ERROR: No clip selected");
            return;
        }

        var currentClip = selectedClips[0];
        var currentName = currentClip.name;
        
        var currentInfo = extractSceneNumber(currentName);
        if (!currentInfo) {
            alert("ERROR: No scene number found in clip name: " + currentName);
            return;
        }
        
        var nextNumberStr = padNumber(
            currentInfo.number + 1, 
            currentInfo.numberStr.length
        );

        var allItems = [];
        findAllProjectItems(app.project.rootItem, allItems);
        
        var expectedNextName = currentInfo.prefix + nextNumberStr + currentInfo.suffix;
        
        var nextProjectItem = null;
        for (var i = 0; i < allItems.length; i++) {
            if (allItems[i].name === expectedNextName) {
                nextProjectItem = allItems[i];
                break;
            }
        }
        
        if (!nextProjectItem) {
            alert("ERROR: Could not find next scene: " + expectedNextName);
            return;
        }
        
        // ---------------------------------------
        // 1) Capture original timing from current clip
        // ---------------------------------------
        var originalStart = currentClip.start.seconds;
        var originalEnd = currentClip.end.seconds;

        // Remove the original clip from the timeline
        currentClip.remove(false, false);

        // Insert the replacement clip into the first video track
        var track = sequence.videoTracks[0];
        
        // This may return either a Boolean or a TrackItem, depending on PPro version
        var insertionResult = track.insertClip(nextProjectItem, originalStart);

        // ---------------------------------------
        // 2) Locate the newly inserted clip
        // ---------------------------------------
        var newClip = null;
        
        if (typeof insertionResult === "object") {
            // In some (newer) versions of PPro, insertClip() can return the new clip directly
            newClip = insertionResult;
        } else if (insertionResult === true) {
            // If insertionResult is just boolean 'true', we have to find the trackItem manually
            newClip = findInsertedClip(track, originalStart);
        }

        if (!newClip) {
            alert("ERROR: Failed to insert new clip or locate it on timeline");
            return;
        }
        
        // ---------------------------------------
        // 3) Adjust out point of the newly inserted clip
        // ---------------------------------------
        var newOutTime = new Time();
        newOutTime.seconds = originalEnd;
        newClip.end = newOutTime;

    } catch (err) {
        alert("SCRIPT ERROR: " + err.toString());
    }
}

findNextScene();

// Select clip at playhead function
function selectItemAtPlayhead() {
    // Get the active sequence
    var sequence = app.project.activeSequence;
    
    if (!sequence) {
        alert("No active sequence found");
        return;
    }
    
    // Get playhead position in time
    var playheadTime = sequence.getPlayerPosition();
    
    // Clear current selection
    sequence.setSelection([], []); 
    
    // Loop through all video tracks
    for (var v = 0; v < sequence.videoTracks.numTracks; v++) {
        var track = sequence.videoTracks[v];
        
        // Loop through clips in track
        for (var c = 0; c < track.clips.numItems; c++) {
            var clip = track.clips[c];
            
            // Get clip start and end times
            var clipStartTime = clip.start;
            var clipEndTime = clip.end;
            
            // Check if playhead is within clip boundaries
            if (playheadTime.seconds >= clipStartTime.seconds && 
                playheadTime.seconds <= clipEndTime.seconds) {
                // Select the clip
                sequence.setSelection([clip], []);
                return; // Exit after finding intersection
            }
        }
    }
    
    // Also check audio tracks
    for (var a = 0; a < sequence.audioTracks.numTracks; a++) {
        var track = sequence.audioTracks[a];
        
        for (var c = 0; c < track.clips.numItems; c++) {
            var clip = track.clips[c];
            
            var clipStartTime = clip.start;
            var clipEndTime = clip.end;
            
            if (playheadTime.seconds >= clipStartTime.seconds && 
                playheadTime.seconds <= clipEndTime.seconds) {
                sequence.setSelection([clip], []);
                return;
            }
        }
    }
}

// Execute both functions
selectItemAtPlayhead();