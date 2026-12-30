import { screen } from "../../../lib/tvScreen";
export const dynamic = "force-dynamic";
export function GET() {
  return screen(false);
}
