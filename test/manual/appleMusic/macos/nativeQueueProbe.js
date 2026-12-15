// Read-only JXA probe for the system Music queue. Keep all identifiers in memory.
/* global Application, delay -- Globals provided by osascript's JavaScript for Automation runtime. */
// eslint-disable-next-line no-unused-vars -- osascript calls run() as the script entry point.
function run(argv) {
    const count = Number(argv.length ? argv[0] : 1);
    if (argv.length > 1 || !Number.isInteger(count) || count < 1 || count > 1200) {
        throw new Error('Expected a sample count between 1 and 1200.');
    }
    const music = Application('com.apple.Music');
    let lastId = null;
    for (let index = 0; index < count; index++) {
        if (index) delay(0.5);
        if (!music.running()) {
            console.log(JSON.stringify({ state: 'closed' }));
            return;
        }
        let state;
        try {
            state = music.playerState();
            if (state === 'stopped') {
                lastId = null;
                console.log(JSON.stringify({ state }));
                continue;
            }
            const track = music.currentTrack;
            const id = track.persistentID();
            const durationMs = Math.round(track.duration() * 1000);
            const positionMs = Math.round(music.playerPosition() * 1000);
            let hasArtwork = null;
            try {
                hasArtwork = track.artworks.length > 0;
            } catch {
                // Missing artwork must not prevent timing measurements.
            }
            // The currentTrack specifier can resolve to a new song between Apple events.
            const endState = music.playerState();
            if (endState === 'stopped') {
                lastId = null;
                console.log(JSON.stringify({ state: endState }));
                continue;
            }
            if (!id || id === '0000000000000000' || music.currentTrack.persistentID() !== id ||
                state !== endState || !Number.isFinite(positionMs) || positionMs < 0 ||
                !Number.isFinite(durationMs) || durationMs <= 0) {
                console.log(JSON.stringify({ state: 'unavailable' }));
                continue;
            }
            const changed = lastId !== null && id !== lastId;
            lastId = id;
            console.log(JSON.stringify({ state, changed, positionMs, durationMs, hasArtwork }));
        } catch (error) {
            if (!music.running() || error.errorNumber === -600 || error.number === -600) {
                console.log(JSON.stringify({ state: 'closed' }));
                return;
            }
            if (error.errorNumber === -1743 || error.number === -1743) {
                throw new Error('Music automation access denied.', { cause: error });
            }
            if (!state || (error.errorNumber !== -1728 && error.number !== -1728)) {
                throw new Error('Cannot read the Music player.', { cause: error });
            }
            lastId = null;
            console.log(JSON.stringify({ state: 'unavailable' }));
        }
    }
}
