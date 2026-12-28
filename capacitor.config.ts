import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.axstudio.ludoax',
  appName: 'Ludo AX',
  webDir: 'dist',
  server: {
    url: 'https://ludo-three-indol.vercel.app',
    cleartext: false,
    allowNavigation: ['ludo-three-indol.vercel.app'],
  },
};

export default config;
