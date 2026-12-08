# Smoke and dust tile edges

June 2020, Smoke and dust, the Saharan dust tour stop ("The dust streams west over the Atlantic"). Desktop is 1440x900. Phone is 390x844.

The dark patch over West Africa is real MERRA-2 haze, not a stale tile. The hard edges were GIBS repeating each half-degree cell. A level 5 tile is that grid drawn as flat squares. The same colors at level 3 match the level 0 tile exactly.

`raw-gibs-level5-june-2020.png` is the raw tile:

https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/MERRA2_Total_Aerosol_Optical_Thickness_550nm_Extinction_Monthly/default/2020-06-01/2km/5/6/19.png

It covers 27N to 36N and 9W to 0.

The globe now stops at the source grid and blends those cells, so the plume stays one continuous field. The same cap is on air temperature, rain, soil moisture, land temperature, snow, and ocean temperature. Vegetation, land cover, and terrain were already one cell per texel.

Before:

![Desktop before](before-desktop-1440x900.png)

![Phone before](before-phone-390x844.png)

After:

![Desktop after](after-desktop-1440x900.png)

![Phone after](after-phone-390x844.png)

Raw GIBS tile (level 5):

![Raw GIBS tile](raw-gibs-level5-june-2020.png)
