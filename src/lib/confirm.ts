import { Alert, Platform } from 'react-native';

type Options = { title: string; message: string; confirmLabel: string; destructive?: boolean };

/**
 * A yes/no dialog that also works on web, where react-native-web's Alert.alert
 * shows nothing and calls no button.
 */
export function confirm({ title, message, confirmLabel, destructive }: Options): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? false);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        {
          text: confirmLabel,
          style: destructive ? 'destructive' : 'default',
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
