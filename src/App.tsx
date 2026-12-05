import { useRoute } from './lib/router';
import { Home } from './screens/Home';
import { RegionScreen } from './screens/RegionScreen';
import { CountryScreen } from './screens/CountryScreen';

export default function App() {
  const [page, id] = useRoute();
  if (page === 'region' && id) return <RegionScreen id={id} />;
  if (page === 'country' && id) return <CountryScreen id={id} />;
  return <Home />;
}
