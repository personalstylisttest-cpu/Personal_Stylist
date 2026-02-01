import { AppRegistry } from 'react-native';
import App from './App';

// Register the app for web
AppRegistry.registerComponent('PersonalStylist', () => App);

// For web, we need to run the app
AppRegistry.runApplication('PersonalStylist', {
  initialProps: {},
  rootTag: document.getElementById('root'),
});

