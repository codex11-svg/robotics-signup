/* Images are imported (not served from /public) so Vite inlines them as
   base64 data URIs into the single-file build — they can never 404. */
import heroRcCar from "./hero-rc-car.webp";
import soldering from "./soldering.webp";
import espBoard from "./esp-board.webp";
import cadDesign from "./cad-design.webp";
import multimeter from "./multimeter.webp";
import robotArm from "./robot-arm.webp";
import arena from "./arena.webp";
import mentorHelp from "./mentor-help.webp";
import trophy from "./trophy.webp";
import campus from "./campus.webp";

export const IMG = {
  hero: heroRcCar,
  soldering,
  esp: espBoard,
  cad: cadDesign,
  multimeter,
  robotArm,
  arena,
  mentor: mentorHelp,
  trophy,
  campus,
};
