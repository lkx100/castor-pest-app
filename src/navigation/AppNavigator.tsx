import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import LandingScreen from '../screens/LandingScreen';
import PredictionScreen from '../screens/PredictionScreen';

export type RootStackParamList = {
  Landing: undefined;
  Prediction: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      initialRouteName="Landing"
      screenOptions={{
        headerShown: false,
      }}>
      <Stack.Screen name="Landing" component={LandingScreen} />
      <Stack.Screen name="Prediction" component={PredictionScreen} />
    </Stack.Navigator>
  );
};

export default AppNavigator;
