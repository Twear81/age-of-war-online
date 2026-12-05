import { screen } from "../app/store";
import { MatchScreen } from "./match/MatchScreen";
import { MenuScreen } from "./menu/MenuScreen";

/** Racine : menu ou partie. Une partie = une session réseau + un jeu Phaser, détruits en sortant. */
export function App() {
  const current = screen.value;
  return current.name === "match" ? (
    <MatchScreen key={current.session.room.roomId} session={current.session} />
  ) : (
    <MenuScreen message={current.message} />
  );
}
