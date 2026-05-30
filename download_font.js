import fs from 'fs';
import path from 'path';

const FONTS = {
    'Roboto-Regular.ttf': 'https://raw.githubusercontent.com/googlefonts/roboto-2/main/src/hinted/Roboto-Regular.ttf',
    'Inter-Regular.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/inter/static/Inter-Regular.ttf',
    'PlayfairDisplay-Regular.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/playfairdisplay/static/PlayfairDisplay-Regular.ttf'
};

const FONTS_DIR = './fonts';

async function main() {
    if (!fs.existsSync(FONTS_DIR)) {
        fs.mkdirSync(FONTS_DIR);
    }
    
    for (const [filename, url] of Object.entries(FONTS)) {
        const dest = path.join(FONTS_DIR, filename);
        console.log(`Downloading ${filename} to ${dest}...`);
        const res = await fetch(url);
        if (!res.ok) {
            console.error(`Failed to download ${filename}: ${res.statusText}`);
            continue;
        }
        const arrayBuffer = await res.arrayBuffer();
        fs.writeFileSync(dest, Buffer.from(arrayBuffer));
        console.log(`Saved ${filename} successfully.`);
    }
    console.log("All font downloads completed!");
}

main().catch(console.error);
