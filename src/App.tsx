import { useRoute } from './lib/router';
import { Home } from './screens/Home';
import { RegionScreen } from './screens/RegionScreen';
import { CountryScreen } from './screens/CountryScreen';
import { CardsScreen } from './screens/CardsScreen';
import { ExploreScreen } from './screens/ExploreScreen';
import { TabBar } from './components/TabBar';

export default function App() {
  const [page, id] = useRoute();
  let screen;
  let tab = 'learn';
  if (page === 'region' && id) screen = <RegionScreen id={id} />;
  else if (page === 'country' && id) screen = <CountryScreen id={id} />;
  else if (page === 'cards' && id) screen = <CardsScreen key={id} regionId={id} />;
  else if (page === 'explore') {
    screen = <ExploreScreen />;
    tab = 'explore';
  } else screen = <Home />;
  return (
    <>
      <main className="app-main">{screen}</main>
      <TabBar active={tab} />
    </>
  );
}
