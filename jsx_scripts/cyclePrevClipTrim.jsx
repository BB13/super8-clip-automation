// PreviousSceneSwapper.jsx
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
            number: parseInt(lastNumber, 10),
            prefix: name.substring(0, name.lastIndexOf(lastNumber)),
            suffix: name.substring(name.lastIndexOf(lastNumber) + lastNumber.length)
        };
    }
    return null;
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

function findPreviousScene() {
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
        
        if (currentInfo.number <= 1) {
            alert("ERROR: Already at first scene");
            return;
        }
        
        var prevNumber = currentInfo.number - 1;
        var expectedPrevName = currentInfo.prefix + prevNumber + currentInfo.suffix;
        
        var allItems = [];
        findAllProjectItems(app.project.rootItem, allItems);
        
        var prevProjectItem = null;
        for (var i = 0; i < allItems.length; i++) {
            if (allItems[i].name === expectedPrevName) {
                prevProjectItem = allItems[i];
                break;
            }
        }
        
        if (!prevProjectItem) {
            alert("ERROR: Could not find previous scene: " + expectedPrevName);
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
        var insertionResult = track.insertClip(prevProjectItem, originalStart);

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

findPreviousScene();

// Select clip at playhead function
function selectItemAtPlayhead() {
    var sequence = app.project.activeSequence;
    
    if (!sequence) {
        alert("No active sequence found");
        return;
    }
    
    var playheadTime = sequence.getPlayerPosition();
    sequence.setSelection([], []); 
    
    // Loop through all video tracks
    for (var v = 0; v < sequence.videoTracks.numTracks; v++) {
        var track = sequence.videoTracks[v];
        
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