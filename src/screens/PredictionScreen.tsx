import React, {useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  StatusBar,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import {Dropdown} from 'react-native-element-dropdown';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {
  runInference,
  getAvailableModels,
  ModelConfig,
  DEFAULT_MODEL_ID,
} from '../services/inference';

// Define PredictionResult type locally (matches runInference return type)
interface PredictionResult {
  className: string;
  confidence: number;
  allProbabilities: Array<{className: string; probability: number}>;
  rawOutput: number[];
  timing: {
    preprocessing: number;
    inference: number;
    postprocessing: number;
    total: number;
  };
}

const PredictionScreen: React.FC = () => {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>(DEFAULT_MODEL_ID);
  const [error, setError] = useState<string | null>(null);

  const models = getAvailableModels();

  const handleSelectImage = async (source: 'camera' | 'gallery') => {
    const options = {
      mediaType: 'photo' as const,
      quality: 1 as const,
      includeBase64: false,
    };

    try {
      const result =
        source === 'camera'
          ? await launchCamera(options)
          : await launchImageLibrary(options);

      if (result.didCancel) {
        return;
      }

      if (result.errorCode) {
        Alert.alert('Error', result.errorMessage || 'Failed to select image');
        return;
      }

      if (result.assets && result.assets[0]?.uri) {
        const uri = result.assets[0].uri;
        setImageUri(uri);
        setPrediction(null);
        setError(null);
        await performInference(uri);
      }
    } catch (error) {
      console.error('Image selection error:', error);
      Alert.alert('Error', 'Failed to select image');
    }
  };

  const performInference = async (uri: string) => {
    setIsLoading(true);
    setIsModelLoading(true);
    setError(null);
    try {
      const result = await runInference(uri, selectedModel);
      setPrediction(result);
    } catch (err) {
      console.error('Inference error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to run inference';
      setError(errorMessage);
      Alert.alert('Inference Error', errorMessage);
    } finally {
      setIsLoading(false);
      setIsModelLoading(false);
    }
  };

  const getClassColor = (className: string): string => {
    switch (className) {
      case 'Healthy leaf':
        return '#4CAF50';
      case 'Spodoptera':
        return '#f44336';
      case 'Semilooper':
        return '#FF9800';
      default:
        return '#4a90d9';
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
      
      <Text style={styles.title}>Image Classification</Text>
      <Text style={styles.subtitle}>Select an image to classify</Text>

      <View style={styles.dropdownContainer}>
        <Text style={styles.dropdownLabel}>Model</Text>
        <Dropdown
          style={[
            styles.dropdown,
            isLoading && styles.dropdownDisabled,
          ]}
          containerStyle={styles.dropdownListContainer}
          placeholderStyle={styles.dropdownText}
          selectedTextStyle={styles.dropdownText}
          itemTextStyle={styles.dropdownItemText}
          activeColor="#3d3d5c"
          data={models}
          labelField="label"
          valueField="id"
          placeholder="Select model"
          value={selectedModel}
          onChange={(item: ModelConfig) => setSelectedModel(item.id)}
          disable={isLoading}
        />
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>⚠️ {error}</Text>
        </View>
      )}

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={styles.selectButton}
          onPress={() => handleSelectImage('camera')}
          disabled={isLoading}>
          <Text style={styles.buttonText}>📷 Camera</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.selectButton}
          onPress={() => handleSelectImage('gallery')}
          disabled={isLoading}>
          <Text style={styles.buttonText}>🖼️ Gallery</Text>
        </TouchableOpacity>
      </View>

      {imageUri && (
        <View style={styles.imageContainer}>
          <Image source={{uri: imageUri}} style={styles.image} resizeMode="contain" />
        </View>
      )}

      {isLoading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4a90d9" />
          <Text style={styles.loadingText}>
            {isModelLoading ? 'Loading model...' : 'Running inference...'}
          </Text>
        </View>
      )}

      {prediction && !isLoading && (
        <View style={styles.resultContainer}>
          <Text style={styles.resultTitle}>Prediction Result</Text>
          <View
            style={[
              styles.resultCard,
              {borderLeftColor: getClassColor(prediction.className)},
            ]}>
            <Text style={styles.className}>{prediction.className}</Text>
            <Text style={styles.confidence}>
              Confidence: {(prediction.confidence * 100).toFixed(2)}%
            </Text>
          </View>
          
          <Text style={styles.allClassesTitle}>All Classes:</Text>
          {prediction.allProbabilities.map((prob, index) => (
            <View key={index} style={styles.probabilityRow}>
              <Text style={styles.probabilityClass}>{prob.className}</Text>
              <View style={styles.probabilityBarContainer}>
                <View
                  style={[
                    styles.probabilityBar,
                    {
                      width: `${prob.probability * 100}%`,
                      backgroundColor: getClassColor(prob.className),
                    },
                  ]}
                />
              </View>
              <Text style={styles.probabilityValue}>
                {(prob.probability * 100).toFixed(1)}%
              </Text>
            </View>
          ))}

          <View style={styles.timingContainer}>
            <Text style={styles.timingTitle}>⏱️ Timing</Text>
            <View style={styles.timingRow}>
              <Text style={styles.timingLabel}>Preprocessing:</Text>
              <Text style={styles.timingValue}>{prediction.timing.preprocessing}ms</Text>
            </View>
            <View style={styles.timingRow}>
              <Text style={styles.timingLabel}>Inference:</Text>
              <Text style={styles.timingValue}>{prediction.timing.inference}ms</Text>
            </View>
            <View style={styles.timingRow}>
              <Text style={styles.timingLabel}>Post-processing:</Text>
              <Text style={styles.timingValue}>{prediction.timing.postprocessing}ms</Text>
            </View>
            <View style={[styles.timingRow, styles.timingTotalRow]}>
              <Text style={styles.timingLabelTotal}>Total:</Text>
              <Text style={styles.timingValueTotal}>{prediction.timing.total}ms</Text>
            </View>
          </View>

          <Text style={{color: '#666', fontSize: 10, marginTop: 12, fontFamily: 'monospace'}}>
            Raw output: [{prediction.rawOutput.map(v => v.toFixed(4)).join(', ')}]
          </Text>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  scrollContent: {
    padding: 20,
    paddingTop: 50,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#a0a0a0',
    textAlign: 'center',
    marginBottom: 20,
  },
  dropdownContainer: {
    marginBottom: 20,
  },
  dropdownLabel: {
    fontSize: 14,
    color: '#a0a0a0',
    marginBottom: 8,
  },
  dropdown: {
    backgroundColor: '#2d2d44',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#4a90d9',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dropdownDisabled: {
    opacity: 0.5,
  },
  dropdownListContainer: {
    backgroundColor: '#2d2d44',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#4a90d9',
  },
  dropdownText: {
    color: '#ffffff',
    fontSize: 16,
  },
  dropdownItemText: {
    color: '#ffffff',
    fontSize: 16,
  },
  errorContainer: {
    backgroundColor: 'rgba(244, 67, 54, 0.1)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#f44336',
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#f44336',
    fontSize: 14,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 20,
  },
  selectButton: {
    backgroundColor: '#2d2d44',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#4a90d9',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  imageContainer: {
    alignItems: 'center',
    marginVertical: 20,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#2d2d44',
  },
  image: {
    width: '100%',
    height: 250,
    borderRadius: 12,
  },
  loadingContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  loadingText: {
    color: '#a0a0a0',
    marginTop: 10,
    fontSize: 14,
  },
  resultContainer: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#2d2d44',
    borderRadius: 12,
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 12,
  },
  resultCard: {
    backgroundColor: '#1a1a2e',
    padding: 16,
    borderRadius: 8,
    borderLeftWidth: 4,
    marginBottom: 16,
  },
  className: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  confidence: {
    fontSize: 16,
    color: '#a0a0a0',
    marginTop: 4,
  },
  allClassesTitle: {
    fontSize: 14,
    color: '#a0a0a0',
    marginBottom: 8,
  },
  probabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  probabilityClass: {
    color: '#ffffff',
    width: 100,
    fontSize: 12,
  },
  probabilityBarContainer: {
    flex: 1,
    height: 8,
    backgroundColor: '#1a1a2e',
    borderRadius: 4,
    marginHorizontal: 8,
    overflow: 'hidden',
  },
  probabilityBar: {
    height: '100%',
    borderRadius: 4,
  },
  probabilityValue: {
    color: '#a0a0a0',
    width: 50,
    fontSize: 12,
    textAlign: 'right',
  },
  timingContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#3d3d5c',
  },
  timingTitle: {
    fontSize: 14,
    color: '#a0a0a0',
    marginBottom: 8,
  },
  timingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  timingLabel: {
    color: '#808080',
    fontSize: 12,
  },
  timingValue: {
    color: '#a0a0a0',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  timingTotalRow: {
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#3d3d5c',
  },
  timingLabelTotal: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  timingValueTotal: {
    color: '#4a90d9',
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
});

export default PredictionScreen;
