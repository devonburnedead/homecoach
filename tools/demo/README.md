# Demo videos

The how-to videos in `demo/` show one Mixamo character, Sporty Granny, moving with Mixamo motion capture.
Mixamo animations are royalty free. The FBX files come from the Hugging Face snapshot
`Linzhan/Mixamo-Animations-Characters`: characters are under `character/` and clips under `animation/`.

1. Put `Sporty_Granny.fbx` and the clips listed below in `tools/demo/mixdata/`. Then run `npm i` here.
2. Run `python3 save.py <this folder>`. It serves the folder on 127.0.0.1:8766 and saves frames that pages POST to it.
3. Open `batch.html?jobs=<JSON list of r.html query strings>` in Chromium. Frames go to `frames/<out>/`.
4. Run `python3 encode.py frames ../../demo`. It crops every move to the figure and writes `<id>.mp4` (720 px, 24 fps)
   and `<id>.jpg`.

Jobs used for v1.9, each with `&size=960&fps=24`:

| Move | r.html query |
|---|---|
| march | `clip=Idle&out=f_march&proc=march&hx=1&kx=-1&axs=-1&hold=0.5&to=2.2&per=1.1&pin=1&view=side3` |
| raise | `clip=Jumping_Jacks&out=f_raise&still=LeftRight&flaty=1&pin=1&view=front&speed=0.5` |
| squat | `clip=Stand_To_Sit&out=f_sq1&chair=-0.44&view=side3`, then `clip=Sit_To_Stand&out=f_sq2&chair=-0.44&oz=-0.42&view=side3` |
| punch | `clip=Jab_Cross&out=f_punch&view=q3&pin=1` |
| step | `clip=Medium_Left_Side_Step&out=f_st1&upper=Idle&view=front`, then `clip=Medium_Right_Side_Step&out=f_st2&upper=Idle&view=front&ox=0.345` |
| jacks | `clip=Jumping_Jacks&out=f_jk1&still=Right&flaty=1&pin=1&view=front&speed=0.6`, then the same with `out=f_jk2&still=Left` |
| bend | `clip=Jumping_Jacks&out=f_bend&proc=bend&hold=0&per=3&amp=1&to=3&flaty=1&pin=1&view=front` |
| hinge | `clip=Idle&out=f_bow&proc=hinge&hold=0.5&per=2.6&amp=0.9&to=2.6&pin=1&view=side&gx=1&hb=14` |
| hamcurl | `clip=Idle&out=f_hamcurl&proc=hamcurl&hold=0.5&per=2.2&to=2.2&pin=1&view=side3` |
| press | `clip=Idle&out=f_press&proc=press&hold=0.5&per=2.4&to=2.4&pin=1&view=front` |
| open | `clip=Idle&out=f_open&proc=open&hold=0.5&per=2.8&to=2.8&pin=1&view=front` |
| lunge | `clip=Idle&out=f_lunge&proc=lunge&hold=0.5&per=3.4&to=3.4&pin=1&view=side3` |
| balance | `clip=Idle&out=f_balance&proc=balance&hold=0.5&per=4.0&to=4.0&pin=1&view=front` |
| uppercut | `clip=Idle&out=f_uppercut&proc=uppercut&hold=0.5&per=1.8&to=1.8&pin=1&view=q3` |
| cross | `clip=Idle&out=f_cross&proc=cross&hold=0.5&per=2.4&to=2.4&pin=1&view=front` |
| sumo | `clip=Idle&out=f_sumo&proc=sumo&hold=0.5&per=2.6&to=2.6&pin=1&view=front` |
| abduct | `clip=Idle&out=f_abduct&proc=abduct&hold=0.5&per=2.4&to=2.4&pin=1&view=front` |

For `lateral` and `thold`, reuse frames 12–25 of `raise.mp4`. Play them backwards at half speed,
hold the last frame for 0.3 or 4 seconds respectively, then return at half speed. Use the frame
at 1.1 seconds for the 320 px poster.

Some options change the motion. `still` keeps a leg straight, which turns a jumping jack into a step jack.
`flaty` stops the bounce. `proc` poses the rig in code for march, bend and hinge, because Mixamo has no clip for
them. `hold` freezes the base clip at one moment. `upper=Idle` takes the arms and spine from the Idle clip, so the side steps lose the boxing guard.
