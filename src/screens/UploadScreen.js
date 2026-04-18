import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Image, ActivityIndicator, Alert, ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { uploadImageToCloudinary } from '../config/cloudinary';
import { useFocusEffect } from '@react-navigation/native';

export default function UploadScreen({ navigation }) {
  const { user, maktabName } = useAuth();
  const [imageUri, setImageUri] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Reset form every time screen comes into focus
  useFocusEffect(
    useCallback(() => {
      setImageUri(null);
      setUploading(false);
    }, [])
  );

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Please allow gallery access in your phone settings.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      });
      if (!result.canceled && result.assets?.length > 0) {
        setImageUri(result.assets[0].uri);
      }
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const takePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Please allow camera access in your phone settings.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.85,
      });
      if (!result.canceled && result.assets?.length > 0) {
        setImageUri(result.assets[0].uri);
      }
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const handleUpload = async () => {
    if (!imageUri) {
      Alert.alert('No Image', 'Please select or take a photo first.');
      return;
    }
    setUploading(true);
    try {
      // 1. Upload image to Cloudinary
      const imageUrl = await uploadImageToCloudinary(imageUri);

      // 2. Save/overwrite this maktab's single upload document
      await setDoc(doc(db, 'uploads', user.uid), {
        maktabName,
        uid: user.uid,
        imageUrl,
        createdAt: serverTimestamp(),
      });

      Alert.alert('Success', 'Naksha Mahana uploaded successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      console.error(error);
      Alert.alert('Upload Failed', error.message || 'Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Home button */}
      <TouchableOpacity style={styles.homeBtn} onPress={() => navigation.navigate('Home')}>
        <Text style={styles.homeBtnText}>← Home</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Upload Naksha Mahana</Text>
      <Text style={styles.maktabBadge}>{maktabName}</Text>

      {/* Image Preview */}
      <TouchableOpacity style={styles.imagePlaceholder} onPress={pickImage}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="contain" />
        ) : (
          <Text style={styles.placeholderText}>Tap to select image from gallery</Text>
        )}
      </TouchableOpacity>

      <View style={styles.row}>
        <TouchableOpacity style={[styles.btn, styles.galleryBtn]} onPress={pickImage}>
          <Text style={styles.btnText}>📁 Gallery</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.cameraBtn]} onPress={takePhoto}>
          <Text style={styles.btnText}>📷 Camera</Text>
        </TouchableOpacity>
      </View>

      {/* Submit */}
      <TouchableOpacity
        style={[styles.submitBtn, uploading && styles.submitDisabled]}
        onPress={handleUpload}
        disabled={uploading}
      >
        {uploading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitText}>Upload Naksha Mahana</Text>
        )}
      </TouchableOpacity>

      {/* Change Password */}
      <TouchableOpacity
        style={styles.changePassBtn}
        onPress={() => navigation.navigate('ChangePassword')}
      >
        <Text style={styles.changePassText}>🔒 Change Password</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4f8' },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1a5276', marginBottom: 6 },
  maktabBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#eaf2ff',
    color: '#1a5276',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 20,
  },
  imagePlaceholder: {
    backgroundColor: '#fff',
    borderRadius: 12,
    height: 260,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#aed6f1',
    borderStyle: 'dashed',
    overflow: 'hidden',
    marginBottom: 14,
  },
  preview: { width: '100%', height: '100%' },
  placeholderText: { color: '#aaa', fontSize: 15 },
  row: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  btn: {
    flex: 1, paddingVertical: 12, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  galleryBtn: { backgroundColor: '#2980b9' },
  cameraBtn: { backgroundColor: '#27ae60' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  submitBtn: {
    backgroundColor: '#1a5276', borderRadius: 12,
    paddingVertical: 15, alignItems: 'center',
  },
  submitDisabled: { backgroundColor: '#85929e' },
  submitText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  homeBtn: {
    alignSelf: 'flex-start', marginBottom: 16,
    backgroundColor: '#eaf2ff', borderRadius: 8,
    paddingHorizontal: 14, paddingVertical: 7,
  },
  homeBtnText: { color: '#1a5276', fontWeight: '600', fontSize: 14 },
  changePassBtn: {
    alignItems: 'center', marginTop: 16,
    paddingVertical: 12, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#1a5276',
  },
  changePassText: { color: '#1a5276', fontSize: 15, fontWeight: '600' },
});
