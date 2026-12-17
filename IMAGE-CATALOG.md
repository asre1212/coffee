# Detail images

Images appear only in opened bean details, never collapsed cards. No image
search, external image request, upload, migration or manual resolution is added.
The maintained source is src/app.jsx; app.js is its pinned compiled output.

Priority is an already retained entry.photo raster data URL (PNG/JPEG/WebP/GIF/AVIF),
then an approved exact local catalog match, then the original neutral bag/bean
illustration for Onyx Coffee Lab or Prodigal. Onyx and Prodigal Son are aliases
only in the roaster field; names and stored records are never rewritten. Unknown
roasters without a local photo or approved match show no image. Invalid or failed
images fall through safely. Arbitrary remote URLs, HTML and user SVG are ignored.
The app currently has no authored attachment picker or persistent photo lookup;
this displays photo values already retained by native imports/recovery, without
adding an attachment workflow. Existing export/import/photo data is preserved.

APPROVED_BEAN_IMAGES is deliberately empty. A future entry requires an approved
or licensed local asset, documented permission/attribution, roaster, FULL bean
name, src under ./assets/, credit describing the asset accurately, and approval.
Matching normalizes Unicode/case/whitespace only, plus the explicit roaster aliases;
partial names/origins never qualify. No uncatalogued bean images are bundled.
Add each future asset explicitly to sw.js APP_SHELL, bump its cache version,
rebuild app.js and test offline availability and exact/near-match behavior.
Never include a user's private photo or export in that catalog or repository.

The fallback is an original geometric bag/bean drawing made for this app, without
logos, branded packaging or borrowed artwork. The visible Illustration caption
identifies it as a roaster fallback, not a photograph of the selected bean.
