# Kars Scene Editor 0.1.33

Weather effects set to 0% now stay off when you reopen a local draft, even with other weather active. Set the intended values again and publish once for previously affected scenes.

In Build, choose Select and click a prop or railing. Toggle Blocks movement in the inspector to control that placement independently. Requires Kars 3D Support 0.4.64 or later.

Removed the floating Build button from Play. The active GM can press Tab in a 3D scene or choose Build viewed in the Scenes directory.

Use with 3D Support 0.4.64 or later. The Weather tab gives mist, rain and muddy ground independent controls. Install the optional Strahd Environments module for its prop library, winter ground and frosted slate. Existing maps require no conversion.

### Movement

With 3D Support 0.4.64 or later, choose Select and click a prop or railing. **Blocks movement** applies to that placement only. Check it to stop movement through the object or clear it to allow passage. This leaves sight and targeting unchanged. Duplicate copies inherit the setting and can be edited independently.

### Weather and ground cover

Weather effects set to 0% now stay off when you reopen a local draft, even with other weather active. Set the intended values again and publish once for previously affected scenes.

In Build, select **Weather** in the left toolbar. Drag **Outdoor mist**, **Outdoor rain** or **Mud & puddles** for a live preview. Release to save one change. Set any slider to 0% to turn it off. Mud darkens exposed terrain and roads. Puddles spread across gentler ground and collect in wheel ruts. The pattern stays in place when you adjust the slider, even with rain off. Rain stops at roofs and decks. Mist can drift under open balconies. Krezk snow hides generated grass while preserving the seed and density for Core.

### Pillars and openings

Search Props for pillar to find eight new timber and masonry styles. They fit beneath overhead floors and roofs. New single doors and windows use smaller defaults. Existing openings retain their dimensions.

### Meadow density

With a compatible 3D Support build, select Terrain and set Grass density under Ground cover. Generate foliage starts at Dense (2×). Choose Light (1×), Medium (1.5×), Dense (2×), or Lush (3×). Existing meadows without a density setting stay at Light. Changing density preserves the seed. Regenerate foliage chooses a new seed. Clear foliage keeps the density setting for next time. Undo and Redo also restore the seed.

## Kars Scene Editor 0.1.28

Use with Kars 3D Support 0.4.50. Painting ground now reuses elevation data in undo history, caches unchanged terrain during local saves and draws the stroke outline once per display frame. Each finished stroke still saves synchronously. No conversion is required for previous scenes or local drafts.

## Kars Scene Editor 0.1.27

Use with Kars 3D Support 0.4.49. Keep both packages installed for Play.

Choose Terrain and place a base, or use existing terrain. Base material covers the whole surface beneath local paint. Select Terrain → Paint to draw Meadow, Earth, Cobbles, Dry heath or Shale. Click to dab or drag and release to apply a stroke. The outside ring shows radius and the inside ring shows where the edge starts to soften. Shift + wheel changes radius. Ctrl + wheel changes opacity. Esc cancels the current stroke. Undo and redo apply to whole strokes.

Use Erase to base at 100% opacity and zero softness to restore the entire brush footprint in one pass. Painted soil leaves roads, cliff faces, elevations and navigation intact. Generate foliage on painted Meadow patches from Terrain. Local drafts and published scenes keep brush strokes. Earlier terrain without strokes still uses its original material keys.

# Kars Scene Editor 0.1.25

Use with 3D Support 0.4.47 or later. The Core library has 197 models, including 100 new pieces for inns, homes, workshops, markets, sanctums, villages, dungeons and studies. Search by object name or tag. Enable Surface to place smaller items on a counter. The hall runner and compass inlay lie flat. The armchair, footstool, settee and pew allow movement through their seats.

Use Walls → Door or Window for openings. The Props catalog omits opening shortcuts, including older saved favorites and recent entries. Existing openings remain editable. Keep the Editor package installed to serve Core assets even when the module is disabled in Play.

## Kars Scene Editor 0.1.24

Taproom counter sections now meet flush across the cabinet, top, trim and footrail. The existing asset ID, length and placement dimensions are unchanged.

## Kars Scene Editor 0.1.23

Requires 3D Support 0.4.42. Use Stairs → Rail → Trace to follow corners, openings and a chosen stair side with a live preview. Edit points and gaps, or choose Whole edge for one-click placement. Existing rails stay in place. New exact duplicates are rejected.

## Stair construction

Choose **Solid stone** or **Wood beams** before drawing a flight or attaching foundation steps. In Select, choose the stair and change its construction to update an existing flight. Stone fills the space below the treads. Wood leaves it open between the supports. The same path, width, rise, landings, floor opening and rail settings are retained. Previously saved stairs keep their original appearance until you choose a model. Use matching 3D Support to see both new models.

Update 3D Support to 0.4.42 first. Workshop moves ordinary props without rebuilding the map at every pointer update. Delete removes the selection and asks before removing multiple objects. Long floor lists show 60 entries per page. Publishing no longer creates Foundry levels. Existing levels are retained.

## Grass fields

With matching 3D Support, choose Terrain → Meadow → Generate foliage for short and tall patches, small leaves and occasional seed heads. Regenerate changes the pattern. Clear removes only the field. Undo and redo work for all three. Switching terrain materials hides the field and switching back restores it. The scene stores one seed. Full rebuilds adapt to edited slopes, roads and buildings. The decorative field does not intercept clicks or change movement. No bushes are generated.

## Floors and the Scene Hierarchy

- Use the chevron to expand or collapse a floor. Click the name to work inside with roofs and higher physical stories hidden. **Show all floors** restores the full exterior. Changing floor clears the previous selection. Ground, Foundation and Floor elevations supply automatic rows. For raised foundations use the matching Support cutaway update.
- **New floor** creates a named editing group and work plane. Use the row menu to edit its name, base or ordering. Shift-click, Ctrl-click or Command-click several objects on the board or in the tree and use **Assign to floor**. Pair tools are available with exactly two compatible selections. A pin marks manual assignments. Build cutaways and picking follow the assigned floor. Play uses physical height. Pinning an object upstairs does not lift it. Revert with **Automatic by height**. The up and down row controls order objects. Removing a group leaves the objects in place. These corrections do not move geometry or change Foundry levels, collision, fog or room visibility.
- For a physical storey, select a closed tall wall in Select. **Create upper floor** adds a walkable slab and splits the wall at the specified elevation, keeping lower openings. For a 20 ft wall at +5 the suggested height is +15. Tall rooms are never divided automatically. Review room detection, add stairs separately and check landing space. If the slab would cut an opening or overlap another floor, change the elevation or draw a custom outline with **Floors в†’ Floor в†’ Path**.


## Roads

Choose **Roads в†’ Draw** on terrain. Dirt paths widen at junctions and fade at exposed ends. Set a width from 1 to 50 feet and cross-slope flattening from 0 to 100 percent. Click to place points and drag them to shape the curve. New endpoints within 2 ft of a terrain boundary snap to it for a full-width exit. Existing endpoints can be dragged there. Endpoints and road centerlines attract nearby points. Hold Alt to bypass snapping. Connections are positional. Moving a road away later can require re-snapping a branch.

**Preview road** shows the textured result. **Confirm** commits one undoable edit. Enter previews or confirms, Esc cancels. Use **Reshape** to click an existing road or choose it from the list. Drag a control, click between controls to insert one, or delete the road. The Terrain tool keeps earlier grade-only roads editable. Previous surface choices are preserved in saved data and displayed as dirt. Road edits recalculate from underlying terrain, blending grades at junctions. Roads do not create floor slabs.

A GM scene builder for Foundry Virtual Tabletop. Create gridless 3D scenes with terrain, floors, walls, editable paths, doors, roofs, curved stairs, furniture, lighting and room volumes. Published scenes run with [Kars 3D Support](https://github.com/AlexSerbul/Kars_3D_Support) alone.

Use Support 0.4.42 for protected loading during Build and Play transitions. Canceling a pending Build opening leaves the draft intact and releases any pending editing lock.

## Surface finishes

Use matching Support 0.4.42 for textured surfaces. Keep the Editor module installed to serve Core/surfaces even if disabled for Play. Existing painted faces retain their assignments. Original tinted slabs keep their plain finish until edited.

- In Walls, choose House, Stone or Log before the first point. The choice stays active for new walls during this Build session. Material edits one side of one existing section.
- Choose the floor, foundation or roof finish before drawing. Select an existing object to change its finish in the inspector.
- Use Terrain to apply one finish to the ground without discarding heights. Replace terrain explicitly starts a new height field.
- The texture catalog groups all fourteen choices. Door boards, frames and dressed stone follow the opening and its surrounding wall automatically.

### Split floors and threshold strips

Choose a base floor under Floor boundaries. Split floor uses two clicks to define a straight line through the footprint. Check the preview and confirm. Each part is a separate editable floor. For a material change choose a second adjacent floor at the same height with matching depth and walk settings. Add separator cuts a flush 0.1вЂ“3 ft strip along the shared straight edge. Select the resulting floor strip to recolor it. To remove it without leaving a gap, select the neighboring floor first and merge the strip into it. Merge floors always uses the first floorвЂ™s finish. Undo restores the previous boundaries.

### Chimneys

Select an Open hearth and choose Connect chimney. Set its height from 1 to 100 feet above the mantel before scaling. Make it tall enough to emerge above your roof. Smoke uses the same native light state as the fire. Remove chimney leaves the hearth intact.

### Material colors

Select one object, then open Material colors. Select a part, drag on the wheel or edit the H/S/V controls or hex value. Apply commits all changed parts in one undo step. Reset channel restores one original finish, Reset all clears this object's overrides and Cancel leaves the scene untouched. Changes to the wheel preview in the dialog until applied.

Wall channels follow section order and facing along the path. Each side has separate face and trim controls. Doors and windows appear below the sections. For ground color open Terrain. Core props use the model's named channels, including painted details. Copies carry their own overrides.

## Core props and trees

The Props catalog includes 97 textured models across seven categories. Keep Scene Editor installed to serve its Core files, even when disabled in a world. Back up the world before an upgrade. Older versions cannot render the new models.

Older tables, chairs, beds, chests, shelves, torches and both pillar types now use the corresponding Core models. Their IDs, mounts, rolls and interaction dimensions stay intact. Auto-fit columns follow the floor above. Choose Court column or Square column without Auto-fit for a freestanding model. Opening a saved scene or group leaves its stored data alone. Publishing writes the Core names with compatibility metadata. Keep a backup before upgrading and update Support first.

The linked native light controls toggle flames. Keep Scene Editor installed for its model files even when it is inactive in Play.

Search for tree, pick a species and adjust Height in feet. Small is up to 20, Medium above 20 through 40 and Large above 40 through 60. The model changes when you cross a threshold. In Play a Large tree hides its crown below half the tree height relative to its base. The observed pawn controls the reveal. Zooming alone keeps the same crown state. Props are decorative and do not add collision or line of sight blockers.

On publishing, supported fire sources get linked native AmbientLights. Select Lighting in Play as GM to operate their buttons. Turning one off disables its flame and illumination. A cold firepit stays cold. Existing scenes opt into linking on publication. Independent material names are reserved for recoloring. This release has no color picker.

## Requirements and installation

Use Foundry VTT v14 and Kars 3D Support 0.4.42 or later with authoring API v1 for incremental wall rendering. No particular game system or rules adapter is required. The 3D board uses gridless scenes with a 5 ft grid distance. Stair checks use a 5 ft diameter and height.

1. Back up your world and module folders. In Foundry Setup, open Add-on Modules and choose Install Module. Paste the [Support manifest](https://github.com/AlexSerbul/Kars_3D_Support/releases/latest/download/module.json) into Manifest URL and install. Repeat with the [Scene Editor manifest](https://github.com/AlexSerbul/Kars_SceneEditor/releases/latest/download/module.json).
2. Start Foundry, enable Support and the editor in Manage Modules, then reload.
3. Keep 3D enabled. Use the active GM account. In Scenes, choose **New 3D scene** to view a gridless blank in Build. This leaves the active table alone. An existing map opens in Play. Activate only when ready to move the table.

## Upgrade

Export unfinished drafts, save a native Scene export and back up the world and old module folders. Update Support first and Scene Editor second. Restart and reload all clients. Check an existing scene in Play, then test edits and publication on a copy. Keep browser storage until draft recovery is verified.

## Build workspace in 0.1.11

Only the GM in Build sees the workspace. Tab switches back to Play outside of text fields and dialogs. Use the left rail to choose a tool. Click the current family again to collapse its inspector. The top bar saves the local draft, steps through history and publishes to the scene. The menu holds scene dimensions, export and discard. The bottom bar offers snapping, the grid, hints and camera controls. Fit centers the current objects and zooms within the shared camera limits.

Open Scene Hierarchy from the top bar. Click a floor name to set the working height. Press Up or Down to use the floor buttons from the keyboard while outside a form field. Use the arrow beside it to expand or collapse the floor. Each item appears under the floor at or immediately below its base. A stair belongs to its starting floor and shows the destination height. Search keeps matching parent floors visible. Select a row to edit that object. Shift-click to choose a second item. The active floor uses a green marker and selected objects use gold.

### Wall paths

In Walls в†’ Path, click to fix each point. The wall remains visible between clicks. Hover the first point after placing at least three points to preview a closed loop, then click it to finish. Use right-click or Back to remove the last point, Enter to finish an open path, or Escape to cancel. A first preview can pause while the graphics driver compiles a shader.

## Visual editing

- Choose **Walls в†’ Material** or open **Textures** in the catalog. Hover to identify a section and click to change only the facing side. **Stone Wall** replaces exposed structural timber with staggered masonry and larger corner stones, **Log Wall** adds horizontal logs and **House Wall** restores the original timber and plaster appearance with any existing tints. Painting needs a version of Support with wall face picking. Inserting a control point copies both finishes onto the new section. Removing a point between sections keeps the incoming finish. Undo and redo work before publishing.
- In **Objects** click **Library**. Escape returns without changing the placement choice. Browse Recent, Favorites or the Core categories. Search by name or keyword, press Enter to lock a suggested tag, and click a tag to remove it. Group by pack or tag and sort by name or tag. Choose a tile to arm it. With Surface enabled, hover over the tabletop or another prop to place on top. R rotates. Ctrl plus wheel rotates in smaller steps and Shift plus wheel adjusts scale.
- In **Floors** or **Walls**, choose the base under boundaries and a second matching shape for merge or subtraction. Closed walls need the same elevation and rise. Cut floor without a second selection draws a new opening. Review the actual result and confirm or press Escape. Move obstructing mounted objects and openings first.
- Expand **Scene** to grow the grid in feet. The preview stays local until publishing, just like terrain and structures. Terrain is optional and remains in its existing location. The scene grows from its center.
- Right-click a **Scene Hierarchy** floor or open its ellipsis menu with the keyboard and check **Underground**. A dungeon icon persists when collapsed. Support 0.4.18 or later is required to publish edited floor settings. Each distinct floor or foundation elevation, plus zero, defines a band up to the next elevation. The lowest extends down. Slabs at the same elevation share one setting, so a cave and exterior at the same height cannot have different floor settings. Legacy maps retain their whole-scene setting until a floor is toggled. Older readers treat the whole scene as underground if any band is underground. Draw walls, create the upper floor and stairs, then detect room volumes. Group volumes intended to share discovery. Give playable floors room volumes and leave physical openings for stairs. Check the active room count after detection. Before publishing, Underground warns if there are no usable volumes or placed token centers fall outside them. Token elevation includes the base and excludes the top. Cancel to adjust the room or the token, or continue intentionally. Automatic ceilings do not require a visible roof. Build retains the GM view.
- The roof is visible by default at the highest work plane. Use the floor arrows to move between decks and Roofs to override. Auto roofs restores floor-dependent visibility.

## First build

- The default is a terrain-free floor. Click two opposite corners. Try the Coordinates field with `-20,-10 17.5,10`. Switch to Walls, choose Rect and repeat. Use Door on a straight wall, leaving at least half the opening width on each side. Window defaults to a 3 ft sill.
- Set Base to 10 for an upper Floor, leaving part of the hall open. Return to Base 0. Draw stairs from the foot to a point on the upper floor and press Enter. Leave a clear 6 ft landing on both ends. Use the arrow keys to inspect the 3D floors. Publishing leaves Foundry levels untouched.
- Select a floor and Shift-click a second floor or choose it in the list. Preview a merge or cut and confirm the gold outline. To draw a new cutter select only the floor, then Cut floor. Select a hole to move its vertices or delete it. Stair openings follow their flight.
- In Rooms choose Detect room volumes after changing walls. Inspect the list and correct room grouping or portal sides. A manual room covers its Base to Top. Room names and group membership are independent. For a courtyard, select the highest exposed room volume and enable **Open top**. The gold outline marks its opening at Top. This applies to that volume alone. After splitting levels, check the top selection again. Walls, bridges and roofs remain solid. Existing rooms stay closed above. An observer must see through the opening into the room. Moving the camera or hiding the roof visually does not reveal it. Very narrow gaps between obstacles can be missed. Use Zones to link any world actor to a hazard, enter a UUID directly or set a destination. These links are setup data only.
- Use Objects for furniture, presets and lights. Choose Edit to inspect a selection. Drag the colored axes, rotation or scale handles. Shift-select a second prop to group. Use the item list for obscured objects. To adjust a rail, edit distances along its path in feet and zero-based gap indices.
- **Publish** writes one checked revision. **Play** or Tab leaves Build without publishing and releases the local scene lock. Disable the editor after publishing to test playback. Keep Support enabled.

## Controls and recovery

Tab is rebindable in Foundry under Kars Scene Editor. Click the board first if an input has focus. WASD pans, MMB orbits, Q/E rotate, O switches tactical view, and wheel zooms. Alt bypasses snap. Ctrl+wheel turns props or changes stair rise. Shift+wheel scales props. Right-click removes the last draft point. Enter finishes a path and Escape cancels. Use the toolbar for tool changes, undo, redo and publication.

In **Walls в†’ Material**, click one face or Shift-click to quick paint the room interior or the building exterior in one undo step. This follows the clicked side around closed walls on that floor, including separate wall objects. Opposite faces stay unchanged. Color overrides and opening finishes are preserved.

In **Floors в†’ Foundation**, set height in feet and overhang in inches. Trace the wall centerline. The foundation covers the outer half of the wall plus 3 inches by default. Zero inches places its edge flush with the outer wall face. Select the foundation and choose **Attach entry stairs**, then click an outside edge. Leave enough landing space for the token. The flight follows changes to the foundation and is removed with it.

Committed edits autosave as a local delta against a base snapshot in this browser profile. An unfinished drag or path is transient. Reopen Build in the same world, account and browser to resume. History is kept in memory for up to 50 edits per Build session. Export draft saves a recipe for recovery, distinct from native Scene export. On revision conflict export the draft, Discard, reopen the current scene and reapply wanted edits. Browser storage quotas apply. Keep native world backups.

Only the edited scene is marked work in progress. Players retain their connections. The board lock is a cooperative UI safeguard, with heartbeat expiry. Use trusted users. It does not provide server-side access control, block macros or keep Scene flags secret.

## Rollback

Leave Build. Disable Scene Editor and reload for Support-only play. For native 2D recovery disable Support too. To return to a previous version, stop Foundry and restore both the prior world backup and the prior module folders. Older Support cannot interpret all new geometry. Retain a copy of new maps before rollback.

## Known issues

- Two storeys are the tested scope. Allow broad turns on curved stairs. Rectangular treads overlap at their inner corners. Use Shift when the linked slab obscures a step. A different floor can still obstruct the ray.
- Cone roofs stay separate. A cut that removes any part of an opening is rejected. Legacy trimmed roofs need intact source eaves for opening placement. Shorten a rail before removing the part of the boundary it follows.
- Review automatic room grouping, nested outlines and portal sides. Hazard and teleport links store configuration. Party transfer, automatic discovery and hazard execution require separate integration.
- Local draft history, presets and groups depend on the current browser profile. Keep backups. This version was tested locally. Remote performance and large-world use remain unverified.

## Reusable groups

Place a shelf, chest or other free props in Objects. Choose Edit, select one member and select the other from the second list. Group pair links them. Add part extends a group. Configure the members before grouping or ungroup to revise their individual transforms. The selected member is the pivot. Save group records a named copy in this GM's local browser profile for use on other scenes in the same world.

Choose Objects в†’ Groups, pick the saved name and click to place an independent instance. Placement yaw and scale are relative to the saved group. A copy receives new IDs and uses the new supporting floor. Select a member to move or rotate the group. Forget removes the catalog entry only. A published group has no dependency on the library or the editor.

## Additional controls

- Shift-click vertices, then move them together. With two vertices on a closed wall preview either arc. Review the surviving gold wall before confirming. Clear associated openings first.
- To reach a step behind its own slab in Play, use Shift + right-click or Shift + left-click during movement. In Build choose Terrain в†’ Sample and Shift-click the tread. Normal selection still respects the visible floor.
- To edit a trimmed gable or shed, choose Walls в†’ Door or Window at the roof base. Place the aperture along the original wall line. Patches share one opening list and one swing state. Use Edit for the dimensions or arch. Moving a trimmed roof moves its related faces together. Preview a new cut and confirm only after checking the remaining faces.
- In Terrain choose Cliff and set Inset (0вЂ“0.45), Scale in feet, Angle in degrees and shade. Paint directly, or use Section to select connected steep cells, edit the bands and choose Apply bands. Split section separates two regions. Keep slope and Reset auto change the selected cells. If a large section exceeds the mesh limit, split it or choose zero inset.
- Choose **Stairs → Rail → Trace**. Click a floor edge, cut rim, stair opening or flight side. Follow the edge in either direction and click again to finish. Trace around the corners to choose the longer route. Alt bypasses grid snapping and Esc cancels. **Whole edge** keeps one-click placement. For a flight, the first point locks the side. Use the lower floor to reach the stair and the upper floor to trace its opening.
- Rails leave stair exits open. End a stair rail at the top and trace the matching hole rail to the corner for a rounded return. An external landing has a floor edge instead of a hole. Support with the railRuns authoring API shows the model during hover.
- Select the rail, choose **Previous** or **Next** and adjust **Along (ft)** to move a point. **Insert point** bisects the next span. **Cut span** and **Restore** toggle that interval. **Split here** divides at an interior point. A floor cut or merge preserves a rail if its full run survives.
- On Portal use Polygon, adjust Base before each point, then Finish. Keep the vertices on one vertical plane. In a wall's inspector, Secret allows side selection and explicit per-user discovery.
- Drag a terrain brush, then release to apply the stroke as one undo step. Escape or dragging off the board cancels. Samples lets you Shift-click multiple points at 5 ft or 1 ft intervals. Set height replaces the base value and Offset adds to it.
- For Road set Height before each point and Radius to half the width. Enter finishes. Under Terrain layers, choose a layer to edit its grade, shoulder or side heights. Bake layer writes that one layer to the base and reapplies the others. Bake layers commits the combined surface. Changes to the underlying terrain remain hidden where protected layers override it. Keep maps modest for local storage.
- Edit an authored stair, select Curve and click away from the segment to bow it. Move its handles to refine the flight. Use broad bends. A full-length stair rail follows changes to the path. Select two rails with the same host, guide, scale and side and choose Join rails to bridge the gap between their ends.
- In Objects, search by partial words or tags such as `#storage book`. Choosing a doorway, window, rail or light switches to the corresponding tool. Pillars fit under floors and roof faces at nine points around the base.
- Use O for a near-vertical view over tall walls. In Build, the smaller roof visibility button shows the whole roof. The roof category chooses a construction tool.

## Broken walls

Choose Walls → Breach. Set the active level to the base wall, hover along the span for a preview and click once. Width is the nominal opening at the base in feet. Positive slope widens the sides upward and negative slope narrows them. Lean shifts the center sideways as the break climbs. Sill raises the bottom, and height measures from that point. Fracture controls the irregularity. New fracture changes the pattern.

A single breach continues across aligned straight wall segments, even when their directions differ. Leave 0.6 ft at corners and keep the full damaged area clear of other openings. Floors, roofs and gables remain intact. Select any participating wall and use Breach · linked levels to edit or remove the whole break. Move the walls together to preserve alignment.

## Optional environments

With the Strahd Environments module installed, search the object library for Strahd, Winery, Yester Hill, Krezk, Vallaki, Cabin or Inn. The terrain palette can switch an existing map to Krezk winter. Keep the asset files installed for players who use these scenes, even when the Editor is disabled.

## Iron gate

Choose Walls → Door, enable Leaf and Iron bars, and use Double for a paired gate. The wall inspector can switch a normal hinged door to bars and back. A closed barred gate permits sight and stops movement and line of effect. Open each leaf to clear the passage. Secret doors retain solid panels.

## Cellars and snow

Select an uncut rectangular Floor at 0 ft and choose Cellar below. Width and length follow its first two edges, even after rotation. Offsets start at the first corner. Select a stair edge and set a depth from 8 to 30 ft. The stairs need 1.5 times the depth plus 13 ft along the chosen side, and 12 ft across.

Create cellar adds an editable flagstone floor, stone walls, a room volume and a 5 ft stone flight with a cut through the original floor. It sets the new level underground and opens its cutaway. Undo removes the assembly in one step. Select the ground floor to return. For more complex plans, draw the walls and stairs individually. Use an ordinary secret door to connect an additional room or tunnel.

With the optional environment pack, choose Frost slate on a roof to add windblown snow. Its material is independent of the Krezk terrain palette.

## Balconies and landings

In Select, choose a closed Wall, Floor or Foundation, then Balcony. Pick a straight edge and check the elevation in feet. Wall selections start at the wall top. Floor selections start at their current elevation, so raise it first for an interior gallery. Start measures from the first end of the edge. Span runs along it and Depth extends inward or outward.

Choose a front rail, side returns or an open edge. A gap near the start or end leaves room for stairs. Create balcony adds an ordinary editable floor with the current floor finish and an optional railing. The operation is one Undo step. Add stairs separately and check clearance at both ends. Later host changes do not move the deck. The tool rejects overlaid slabs and offsets crossing the host outline.
