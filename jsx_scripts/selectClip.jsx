// Enable Premiere Pro ExtendScript
#target premiere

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

// Execute the function
selectItemAtPlayhead();