export const environment = {
  production: false,
  apiUrl: window.__dahortaRuntimeConfig?.apiUrl ?? '/api/v1',
  firebase: {
    apiKey: "AIzaSyDNMW1rUTsJwimGA9i0HssFLxurhKslIVU",
    authDomain: "dahorta-dark.firebaseapp.com",
    databaseURL: "https://dahorta-dark-default-rtdb.firebaseio.com",
    projectId: "dahorta-dark",
    storageBucket: "dahorta-dark.appspot.com",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId: "1:587432699476:web:5866e596db07a14232afc1",
    measurementId: "YOUR_MEASUREMENT_ID"
  }
};
