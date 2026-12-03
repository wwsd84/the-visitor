# Six Hours: review round 3 (the 1440p final, shot by shot)

Every finished 1440p shot was checked at full resolution and at phone size (540p). Shots not yet rendered were checked from fresh preview stills (two per shot) before the render reached them. Anything under the bar was rebuilt and its rendered shot thrown away so it renders again.

| Shot | Found | Fix |
|------|-------|-----|
| Cold open (00) | The white-out showed as a grey oval: the global lens vignette sat on top of the white | The vignette fades out under the white-out; corners and centre now match |
| Control room (02, 16, 28, 38) | The observer rendered as a grey, anatomical mannequin (the dark material picked up the room's environment reflections); dust motes in the dark corner read as stars, so the room looked open to space | A truly matte black silhouette; night dust only shows where light catches it; act-3 shot reframed over the shoulder, the figure black against the telescopes in the window |
| Control room at 1440p (16, then 02) | Even with a near-black colour, the observer still rendered blue-grey and anatomical: a standard material reflects about 4 % of every light as uncoloured specular, so the body lit up under the room's lamps | Specular cut to a tenth (physical material): a black figure, with only the screens catching its edge. Both shots rendered again |
| Trajectory (03) and every 3D label | The red "orbit ends here" label sat on Earth's bright limb, half lost at phone size | 3D labels sit on a dark backing |
| Dashcam (04) | The meteor read as a second sun: a round glow, no streak | A hard white head and a glowing ionised trail, less bloom (CSS/SVG filters are dropped over WebGL here, so the glow is built from stacked strokes) |
| 2008 TC3 (06) | 15 s of a static, empty desert while the narration talks about a telescope in Arizona | Real photo of the Catalina Sky Survey dome on Mount Lemmon (Daniel Oberhaus, CC BY-SA 4.0) on "a telescope in Arizona spotted a boulder" |
| Chelyabinsk (09) | 7 s of empty snowfield | The meteor crosses for 7.7 s instead of 4.7: it enters just after the chapter card |
| Window (10) and empty room (32) | After the shock wave the photographed panes were still intact; only small flat triangles fell | The panes are broken: jagged glass left in each frame, bright broken edges, cracks |
| Small size lineup (08) | At 1440p the black scale figure disappeared against the dark trees; labels floated with nothing pointing to their objects; the "≈ 4 M" sizes were thin grey text on branches | A white plaster person, a leader line from every label to its object, labels on a dark backing with larger size text (shared with the 60 m lineup) |
| Every bright sky (Chelyabinsk 09, Paranal 19, dashcam, field) | A pale ring across the sky: the lens vignettes ramped linearly from 55 % of the frame, and on a smooth sky the eye reads that kink as a halo | One shared eased (quadratic) vignette everywhere; no kink, no ring |
| Twilight survey (19) | The "TWILIGHT SURVEY" label sat on top of the photo credit: four lines in one crowded block | Label lifted clear of the credit |
| Pop-card sub-labels (06, 10) | 20 px, under the phone-size minimum | 24 px |
| Globe labels (07, 23, 24, 34) | Site sub-lines ("ARIZONA", "19 HOURS WARNING") in saturated blue/amber at about 15 px: unreadable on a phone. In the corridor shot, the city label grew with the camera's push-in until it ran off the frame | Sub-lines larger, in a light tint; labels scaled up; the corridor label keeps a constant size on screen |
| DART comparison (25) | The launch line sat on Dimorphos; bar labels 20 px | Photo lowered; labels 24 px |
| City at night (26) | Lit "far windows" were landing on a blank wall, a chimney and the rooftop railing: flat squares that broke the photo | Lights only on the real facades (the glass tower, the arched block), as thin dim office strips |
| 60 m lineup (17) | Forced perspective: the person and car stood 33 m from camera, the rock 98 m, so the rock looked 11× a person instead of 33×; shadow acne striped the rock | Person and car at the rock's foot, true scale, ringed with leader lines; shadow bias fixed (the rock's shading is now natural) |
| Phone alert (27) | The fictional alert had no DRAMATIZATION tag | "DRAMATIZATION · NOT A REAL ALERT" |
| Airburst (29) | The plume was a flat orange blob for seconds | Incandescence only in the core and gone in about two seconds; the column is dark, shaded, billowing smoke |
| Airburst at 1440p (29), scored 6 | The particle plume still read as soft CG balls, too small for a 15-megaton burst; the fireball's core lingered as a second sun; the shock shell showed as a hard-edged disc; the red "HIROSHIMA BOMBS" line vanished on the pale sky | Rebuilt with a different technique: a real photograph of an eruption column (Redoubt Volcano, 1990, USGS), matted out of its sky and composited behind the skyline, growing from the bottom up along its own cloud edge, hot for its first second; core gone by 2.7 s; shell removed; the warning label on a solid dark tag |
| Tunguska (30), scored 5.5 | The 3D reconstruction read as primitives: light sticks on a flat beige plane, cone trees on the horizon, black poles at the centre | Rebuilt with a different technique: the real site today from orbit (Sentinel-2), the blast front running out from the epicentre, each tree it reaches drawn falling away from the centre, the 2,150 km² flattened area outlined to scale (labelled approximate), scale bar and north arrow; then the real 1929 photo |
| Shock wave (31) | Still ended on a blank beige frame: the dust front stopped at the camera, and the dust transition into the next shot was fully opaque for 6 frames before the cut | The front passes the camera and the view clears to haze; the dust wipe ramps in |
| DART (37) | The real square footage played with black bars | Framed with a blurred, dark copy of itself |
| Real / fiction card (40) | Small text on the film's honesty beat | Larger, aligned columns |

Machine guardrail added: the stills script deletes its bundle (a full copy of public/) when it finishes, and stale bundles are cleared after 15 minutes. A full disk mid-review was the trigger.
