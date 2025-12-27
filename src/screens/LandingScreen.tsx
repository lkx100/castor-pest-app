import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
} from 'react-native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../navigation/AppNavigator';

type LandingScreenProps = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Landing'>;
};

const LandingScreen: React.FC<LandingScreenProps> = ({navigation}) => {
  const handleGetStarted = () => {
    navigation.navigate('Prediction');
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
      <View style={styles.content}>
        <Text style={styles.title}>Castor-App</Text>
        <Text style={styles.subtitle}>
          On-device leaf disease classification
        </Text>
        <Text style={styles.description}>
          This app is in development phase!{'\n\n'}
          It classifies Castor Pest into 3 classes, Semilooper, Spodoptera & Healthy Leaf. Behind the scene, we have a 3 different models: ResNet-Swin(fusion), Yolo-ViT(fusion) and EfficientNetV2_S model, which is predicting each image. This app will provide you details like, Classification with confidence, inference time & raw predictions (for dev purpose).
        </Text>
      </View>
      <TouchableOpacity style={styles.button} onPress={handleGetStarted}>
        <Text style={styles.buttonText}>Get Started</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 42,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#a0a0a0',
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: '#b0b0b0',
    textAlign: 'center',
    marginTop: 24,
    paddingHorizontal: 10,
    lineHeight: 22,
  },
  button: {
    backgroundColor: '#4a90d9',
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 30,
    marginBottom: 50,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
});

export default LandingScreen;
