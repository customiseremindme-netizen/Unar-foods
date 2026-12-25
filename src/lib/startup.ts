import { getReadyPool } from "@/lib/db/install";
import { getDbConfig } from "@/lib/db/pool";
import { prepareAllPhotos } from "@/lib/photos/store";

/** Gets the server ready for its first visitors. If it fails, pages still do all of this by themselves. */
export async function warmUp(): Promise<void> {
  if (!getDbConfig()) return;
  await getReadyPool();
  // Visitors who came right at the start go first.
  await new Promise((done) => setTimeout(done, 3_000));
  await prepareAllPhotos();
}
