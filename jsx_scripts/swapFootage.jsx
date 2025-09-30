#target premiere

// JumpToSeriesAndScene.jsx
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

function extractSceneInfo(name) {
    // Match pattern like "KS1_5" - will find two numbers
    var nameWithoutExt = name.replace(/\.(mp4|mov|avi|mxf|mp3|wav)$/i, '');
    var numbers = nameWithoutExt.match(/\d+/g);
    
    if (numbers && numbers.length >= 2) {
        var seriesNum = parseInt(numbers[0], 10);
        var sceneNum = parseInt(numbers[1], 10);
        
        // Find the prefix (everything up to the first number)
        var prefix = nameWithoutExt.substring(0, nameWithoutExt.indexOf(numbers[0]));
        
        // Find the middle part (between series number and scene number)
        var middlePart = nameWithoutExt.substring(
            nameWithoutExt.indexOf(numbers[0]) + numbers[0].length,
            nameWithoutExt.indexOf(numbers[1])
        );
        
        // Find the suffix (everything after the scene number)
        var suffix = nameWithoutExt.substring(nameWithoutExt.indexOf(numbers[1]) + numbers[1].length);
        
        return {
            seriesNumber: seriesNum,
            sceneNumber: sceneNum,
            prefix: prefix,
            middlePart: middlePart,
            suffix: suffix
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

function jumpToSeriesAndScene(targetSeries, targetScene) {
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
        var currentName = currentClip.name;
        
        var currentInfo = extractSceneInfo(currentName);
        if (!currentInfo) {
            alert("ERROR: Could not parse scene info from clip name: " + currentName);
            return;
        }

        // Construct the target name
        var expectedTargetName = 
            currentInfo.prefix + 
            targetSeries +
            currentInfo.middlePart + 
            targetScene + 
            currentInfo.suffix;

        var allItems = [];
        findAllProjectItems(app.project.rootItem, allItems);
        
        var targetProjectItem = null;
        for (var i = 0; i < allItems.length; i++) {
            var itemName = allItems[i].name.replace(/\.(mp4|mov|avi|mxf|mp3|wav)$/i, '');
            if (itemName === expectedTargetName) {
                targetProjectItem = allItems[i];
                break;
            }
        }
        
        if (!targetProjectItem) {
            alert("ERROR: Could not find target clip: " + expectedTargetName);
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
        // Get series number
        var seriesInput = prompt("Enter series number (e.g., 1 for KS1):", "");
        if (seriesInput !== null) {
            var seriesNumber = parseInt(seriesInput, 10);
            if (!isNaN(seriesNumber) && seriesNumber > 0) {
                // Get scene number
                var sceneInput = prompt("Enter scene number:", "");
                if (sceneInput !== null) {
                    var sceneNumber = parseInt(sceneInput, 10);
                    if (!isNaN(sceneNumber) && sceneNumber > 0) {
                        jumpToSeriesAndScene(seriesNumber, sceneNumber);
                        selectItemAtPlayhead();
                    } else {
                        alert("Please enter a valid scene number");
                    }
                }
            } else {
                alert("Please enter a valid series number");
            }
        }
    }
} catch (err) {
    alert("MAIN ERROR: " + err.toString());
}