// Web polyfill for BackHandler
export const BackHandler = {
  addEventListener: (eventName, handler) => {
    // For web, we can simulate back button with browser back
    if (eventName === 'hardwareBackPress') {
      const handleBackPress = (e) => {
        e.preventDefault();
        handler();
        return true;
      };
      
      // Listen for browser back button
      window.addEventListener('popstate', handleBackPress);
      
      return {
        remove: () => window.removeEventListener('popstate', handleBackPress)
      };
    }
    return { remove: () => {} };
  },
  removeEventListener: () => {},
  exitApp: () => {
    // For web, we can't really exit the app, but we can close the tab
    if (window.close) {
      window.close();
    }
  },
};

export default BackHandler;
