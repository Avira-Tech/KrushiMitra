import 'react-native-get-random-values';
import { registerRootComponent } from 'expo';
import { Buffer } from 'buffer';
import App from './src/App';

global.Buffer = Buffer;

registerRootComponent(App);
