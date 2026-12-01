"""Build the downloadable extension from its current source files."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parent.parent
with ZipFile(root / 'dist/roomradar-scanner.zip', 'w', ZIP_DEFLATED) as archive:
    for source in sorted((root / 'extension').iterdir()):
        if source.is_file() and source.name != 'criteria.js' and not source.name.startswith('.'):
            archive.write(source, source.name)
    archive.write(root / 'dist/criteria.js', 'criteria.js')
print('Packaged RoomRadar scanner extension')
