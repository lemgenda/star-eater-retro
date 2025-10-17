const tests = [
    'test-player.js','test-enemies.js','test-powerups.js','test-levels.js',
    'test-hud.js','test-modals.js','test-projectiles.js','test-storage.js','test-game.js'
];
const output = document.getElementById('output');
document.getElementById('runTests').addEventListener('click', async () => {
    output.textContent = '';
    for (const t of tests) {
        output.textContent += `Pokrećem ${t}\n`;
        try {
            await import(`./${t}`);
            output.textContent += `${t} završeno.\n`;
        } catch (err) {
            output.textContent += `Greška u ${t}: ${err}\n`;
        }
    }
    output.textContent += '\nSvi testovi pokrenuti.';
});