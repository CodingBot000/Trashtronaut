# Earth Asset Attribution

## Day Earth textures

- Local files: `earth-day-{1024,2048,4096}.ktx2`
- Source: NASA Earth Observatory, Blue Marble: Next Generation
- Modifications: resized, mipmapped and converted to ETC1S KTX2

## Night lights textures

- Local files: `earth-night-{1024,2048,4096}.ktx2`
- Source: NASA GSFC Scientific Visualization Studio, Earth at Night
- Modifications: resized, mipmapped and converted to ETC1S KTX2

## Cloud mask

- Runtime file: `earth-clouds-2048.png`
- Source: NASA GSFC Scientific Visualization Studio, *Components of the Water Cycle*
- Original frame: `clouds.0350.tif` (GEOS-5 global cloud-cover visualization)
- Modifications: extracted the source alpha channel as an 8-bit grayscale PNG
- Use: local visual cloud cover; not live weather data

## City coordinates

- Local file: `cities.min.json`
- Source: project-curated public geographic coordinates
- Modifications: selected cities and game-relevant fields only

No map, imagery or city data API is called at runtime.
