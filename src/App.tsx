import { useRoute } from './lib/router';
import { MapHome } from './screens/MapHome';
import { RegionScreen } from './screens/RegionScreen';
import { CountryScreen } from './screens/CountryScreen';
import { QuizScreen, type Topic } from './screens/QuizScreen';
import { ProgressProvider } from './storage/ProgressContext';
import type { Scope } from './learn/scope';
import { ExploreScreen } from './screens/ExploreScreen';
import { TabBar } from './components/TabBar';

export default function App() {
  const [page, id, sub, topic] = useRoute();
  const scope = (id === 'region' || id === 'continent') && sub ? ({ kind: id, id: sub } as Scope) : null;
  let screen;
  let tab = 'learn';
  if (page === 'region' && id) screen = <RegionScreen id={id} />;
  else if (page === 'country' && id) screen = <CountryScreen id={id} />;
  else if (page === 'learn' && scope) screen = <QuizScreen key={id + sub} scope={scope} topic={topic === 'capitals' ? 'capitals' : undefined as Topic | undefined} />;
  else if (page === 'explore') {
    screen = <ExploreScreen />;
    tab = 'explore';
  } else if (page === 'continent' && id) screen = <MapHome continent={id} />;
  else screen = <MapHome />;
  return (
    <ProgressProvider>
      <main className="app-main">{screen}</main>
      <TabBar active={tab} />
    </ProgressProvider>
  );
}
