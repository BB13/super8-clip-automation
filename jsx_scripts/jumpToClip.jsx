#target premiere

// JumpToClip.jsx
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

function findInsertedClip(track, insertionTime) {
    for (var i = 0; i < track.clips.numItems; i++) {
        var clipItem = track.clips[i];
        if (Math.abs(clipItem.start.seconds - insertionTime) < 0.01) {
            return clipItem;
        }
    }
    return null;
}

function jumpToScene(targetNumber) {
    try {
        if (!app || !app.project) {
            alert("ERROR: Cannot access Premiere Pro project");
            return;
        }

        var sequence = app.project.activeSequence;
        if (!sequence) {
            alert("ERROR: No active sequence found. Please open a sequence.");
            return;
        }

        var selectedClips = sequence.getSelection();
        if (!selectedClips || selectedClips.length === 0) {
            alert("ERROR: No clip selected. Please select a clip first.");
            return;
        }

        var currentClip = selectedClips[0];
        if (!currentClip) {
            alert("ERROR: Cannot access selected clip");
            return;
        }

        var currentName = currentClip.name;
        var currentInfo = extractSceneNumber(currentName);
        if (!currentInfo) {
            alert("ERROR: No scene number found in clip name: " + currentName);
            return;
        }
        
        var expectedTargetName = currentInfo.prefix + targetNumber + currentInfo.suffix;

        var allItems = [];
        findAllProjectItems(app.project.rootItem, allItems);
        
        var targetProjectItem = null;
        for (var i = 0; i < allItems.length; i++) {
            if (allItems[i].name === expectedTargetName) {
                targetProjectItem = allItems[i];
                break;
            }
        }
        
        if (!targetProjectItem) {
            alert("ERROR: Could not find target scene: " + expectedTargetName);
            return;
        }
        
        var originalStart = currentClip.start.seconds;
        var originalEnd = currentClip.end.seconds;

        currentClip.remove(false, false);

        var track = sequence.videoTracks[0];
        if (!track) {
            alert("ERROR: Cannot access video track");
            return;
        }

        var insertionResult = track.insertClip(targetProjectItem, originalStart);

        var newClip = null;
        if (typeof insertionResult === "object") {
            newClip = insertionResult;
        } else if (insertionResult === true) {
            newClip = findInsertedClip(track, originalStart);
        }

        if (!newClip) {
            alert("ERROR: Failed to insert or locate new clip");
            return;
        }

        var newOutTime = new Time();
        newOutTime.seconds = originalEnd;
        newClip.end = newOutTime;

    } catch (err) {
        alert("SCRIPT ERROR: " + err.toString() + "\nLine: " + err.line);
    }
}

function selectItemAtPlayhead() {
    try {
        var sequence = app.project.activeSequence;
        if (!sequence) {
            alert("No active sequence found");
            return;
        }
        
        var playheadTime = sequence.getPlayerPosition();
        sequence.setSelection([], []); 
        
        // Check video tracks
        for (var v = 0; v < sequence.videoTracks.numTracks; v++) {
            var track = sequence.videoTracks[v];
            for (var c = 0; c < track.clips.numItems; c++) {
                var clip = track.clips[c];
                if (playheadTime.seconds >= clip.start.seconds && 
                    playheadTime.seconds <= clip.end.seconds) {
                    sequence.setSelection([clip], []);
                    return;
                }
            }
        }
        
        // Check audio tracks
        for (var a = 0; a < sequence.audioTracks.numTracks; a++) {
            var track = sequence.audioTracks[a];
            for (var c = 0; c < track.clips.numItems; c++) {
                var clip = track.clips[c];
                if (playheadTime.seconds >= clip.start.seconds && 
                    playheadTime.seconds <= clip.end.seconds) {
                    sequence.setSelection([clip], []);
                    return;
                }
            }
        }
    } catch (err) {
        alert("SELECT ERROR: " + err.toString());
    }
}

// Main execution
try {
    if (!app || !app.project) {
        alert("ERROR: Cannot access Premiere Pro. Please ensure the script is run from within Premiere Pro.");
    } else {
        var input = prompt("Enter scene number to jump to:", "");
        if (input !== null) {
            var number = parseInt(input, 10);
            if (!isNaN(number) && number > 0) {
                jumpToScene(number);
                selectItemAtPlayhead();
            } else {
                alert("Please enter a valid scene number");
            }
        }
    }
} catch (err) {
    alert("MAIN ERROR: " + err.toString());
}