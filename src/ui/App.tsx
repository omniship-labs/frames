import { Header } from './Header.tsx';
import { Library } from './Library.tsx';
import { Panel } from './Panel.tsx';
import { Preview } from './Preview.tsx';
import { AppContext, useFrames } from './state.ts';

/** A backdrop with the frame in front of it, and the questions on a sheet beside it. */
export function App() {
  const app = useFrames();
  return (
    <AppContext value={app}>
      <a className="skip" href="#ask">
        Skip to the choices
      </a>
      <main>
        <Header />
        <Preview />
        <Panel />
      </main>
      {app.shelf && <Library />}
    </AppContext>
  );
}
