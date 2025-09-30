#target premiere

function extractSceneNumber(name) {
    // Strip "_used" if it exists
    var cleanName = name.replace("_used", "");
    // Remove file extension
    var nameWithoutExt = cleanName.replace(/\.(mp4|mov|avi|mxf|mp3|wav)$/i, '');
    
    // Look specifically for pattern _S followed by numbers
    var sceneMatch = nameWithoutExt.match(/_S(\d+)/i);
    if (sceneMatch && sceneMatch[1]) {
        return parseInt(sceneMatch[1], 10);
    }
    return null;
}

function isMediaItem(item) {
    var mediaExtensions = /\.(mp4|mov|avi|mxf|mp3|wav)$/i;
    return mediaExtensions.test(item.name);
}

function scanBin(binItem, level) {
    var indent = "";
    for (var i = 0; i < level; i++) indent += "  ";
    
    alert(indent + "Scanning bin: " + binItem.name);
    
    for (var i = 0; i < binItem.children.numItems; i++) {
        var child = binItem.children[i];
        
        if (child.type === ProjectItemType.BIN) {
            scanBin(child, level + 1);
        } else if (isMediaItem(child)) {
            var sceneNumber = extractSceneNumber(child.name);
            if (sceneNumber !== null) {
                alert(indent + "Found clip with scene number " + sceneNumber + ": " + child.name);
                // Try to modify a name
                if (child.name.indexOf("_test") === -1) {
                    var oldName = child.name;
                    try {
                        child.name = oldName + "_test";
                        alert(indent + "Test rename successful: " + oldName + " -> " + child.name);
                        // Immediately change it back
                        child.name = oldName;
                    } catch (err) {
                        alert("Error renaming: " + err.toString());
                    }
                }
            }
        }
    }
}

try {
    alert("Starting media scan...");

    // First get sequence clips and their numbers
    var sequence = app.project.activeSequence;
    var usedNumbers = [];
    
    for (var v = 0; v < sequence.videoTracks.numTracks; v++) {
        var track = sequence.videoTracks[v];
        for (var c = 0; c < track.clips.numItems; c++) {
            var clip = track.clips[c];
            var number = extractSceneNumber(clip.name);
            if (number !== null) {
                usedNumbers.push(number);
            }
        }
    }
    
    alert("Found sequence scene numbers: " + usedNumbers.join(", "));

    // Now scan project
    var projectRootItem = app.project.rootItem;
    scanBin(projectRootItem, 0);
    alert("Done!");
} catch (err) {
    alert("ERROR: " + err.toString());
}