import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import MapView, { Marker, type LatLng } from 'react-native-maps';
import { uploadMemoryPhoto } from '../lib/media';
import { supabase } from '../lib/supabase';
import { tokens } from '../theme/token';

const memoryTypes = ['General', 'Restaurant', 'Reflection', 'Milestone', 'Fish Catch'];

export default function CreateMemory() {
  const [selectedType, setSelectedType] = useState('General');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [placeName, setPlaceName] = useState('');
  const [location, setLocation] = useState<LatLng | null>(null);
  const [showMap, setShowMap] = useState(false);

  async function submitMemory() {
    if (isSaving) return;

    const cleanTitle = title.trim();
    const cleanDescription = description.trim();

    if (cleanTitle.length < 1 || cleanTitle.length > 160) {
      alert('Title must be between 1 and 160 characters.');
      return;
    }

    if (cleanDescription.length > 500) {
      alert('Description must be 500 characters or less.');
      return;
    }

    setIsSaving(true);
    let momentSaved = false;

    try {
      const { data, error: authError } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!data.user) throw new Error('Please sign in again.');

      const userId = data.user.id;

      const { data: memory, error: memoryError } = await supabase
        .from('moments')
        .insert({
          user_id: userId,
          type: selectedType.toLowerCase().replace(' ', '_'),
          title: cleanTitle,
          description: cleanDescription || null,
          place_name: placeName.trim() || null,
          latitude: location?.latitude ?? null,
          longitude: location?.longitude ?? null,
        })
        .select('id')
        .single();

      if (memoryError) throw memoryError;

      momentSaved = true;

      if (photo) {
        const storagePath = await uploadMemoryPhoto(photo, userId, memory.id);

        const { error: mediaError } = await supabase.from('moment_media').insert({
          user_id: userId,
          moment_id: memory.id,
          media_type: 'photo',
          storage_path: storagePath,
          sort_order: 0,
        });

        if (mediaError) throw mediaError;
      }

      alert('Memory saved successfully!');
      resetForm();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';

      if (momentSaved) {
        alert('Memory saved, but the photo could not be attached: ' + message);
        resetForm();
      } else {
        alert('Error saving memory: ' + message);
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function pickImage() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
    });

    if (result.canceled) return;

    setPhoto(result.assets[0]);
  }

  function resetForm() {
    setSelectedType('General');
    setTitle('');
    setDescription('');
    setPhoto(null);
    setPlaceName('');
    setLocation(null);
    setShowMap(false);
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerCard}>
        <Text style={styles.eyebrow}>KEEPSAKE / NEW MEMORY</Text>
        <Text style={styles.pageTitle}>Create Memory</Text>
        <Text style={styles.pageSubtitle}>
          Preserve a meaningful moment and place it on your personal atlas.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Memory Type</Text>
        <Text style={styles.sectionSubtitle}>Choose the type that best fits this moment.</Text>

        <View style={styles.chipRow}>
          {memoryTypes.map((type) => {
            const selected = selectedType === type;

            return (
              <Pressable
                key={type}
                onPress={() => setSelectedType(type)}
                style={[styles.chip, selected ? styles.chipSelected : styles.chipUnselected]}
              >
                <Text
                  style={[
                    styles.chipText,
                    selected ? styles.chipTextSelected : styles.chipTextUnselected,
                  ]}
                >
                  {type}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Memory Details</Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Title</Text>
          <TextInput
            placeholder="e.g. Sunset at the pier"
            placeholderTextColor={tokens.colors.textMuted}
            style={styles.input}
            value={title}
            onChangeText={setTitle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Description</Text>
          <TextInput
            placeholder="What made this moment meaningful?"
            placeholderTextColor={tokens.colors.textMuted}
            multiline
            textAlignVertical="top"
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={setDescription}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Date & Time</Text>
          <TextInput
            placeholder="November 2, 2026 Â· 7:15 PM"
            placeholderTextColor={tokens.colors.textMuted}
            style={styles.input}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Location</Text>
        <Text style={styles.sectionSubtitle}>
          Add an optional location to revisit this memory on the map.
        </Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Place Name</Text>
          <TextInput
            placeholder="e.g. Pier 67"
            placeholderTextColor={tokens.colors.textMuted}
            style={styles.input}
            value={placeName}
            onChangeText={setPlaceName}
          />
        </View>

        <View style={styles.locationCard}>
          <View style={styles.locationBeacon} />
          <View style={styles.locationInfo}>
            <Text style={styles.locationTitle}>
              {location ? 'Location selected' : 'No location selected'}
            </Text>
            {location && (
              <Text style={styles.locationMeta}>
                {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.buttonRow}>
          <Pressable style={styles.secondaryButton} onPress={() => setShowMap(!showMap)}>
            <Text style={styles.secondaryButtonText}>{showMap ? 'Done' : 'Choose on Map'}</Text>
          </Pressable>
          {location && (
            <Pressable style={styles.secondaryButton} onPress={() => setLocation(null)}>
              <Text style={styles.secondaryButtonText}>Clear Location</Text>
            </Pressable>
          )}
        </View>

        {showMap && (
          <>
            <Text style={styles.sectionSubtitle}>Tap the map to place your memory.</Text>
            <MapView
              style={styles.locationMap}
              initialRegion={{
                latitude: location?.latitude ?? 47.8,
                longitude: location?.longitude ?? -122.1,
                latitudeDelta: 0.4,
                longitudeDelta: 0.4,
              }}
              onPress={(event) => setLocation(event.nativeEvent.coordinate)}
            >
              {location && <Marker coordinate={location} />}
            </MapView>
          </>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Media</Text>
        <View style={styles.mediaCard}>
          {photo && <Image source={{ uri: photo.uri }} style={styles.photoPreview} />}
          <Text style={styles.mediaTitle}>Photos & Videos</Text>
          <Text style={styles.mediaSubtitle}>
            Attach images or video that help bring this memory back to life.
          </Text>
          <Pressable style={styles.primaryButton} onPress={pickImage}>
            <Text style={styles.primaryButtonText}>Add Photo</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.footerActions}>
        <Pressable style={styles.primaryButtonLarge} onPress={submitMemory}>
          <Text style={styles.primaryButtonText}>{isSaving ? 'Saving...' : 'Save Memory'}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: tokens.layout.screenGutter,
    paddingBottom: tokens.spacing.xl * 2,
    backgroundColor: tokens.colors.formBackground,
    gap: tokens.spacing.lg,
  },

  headerCard: {
    backgroundColor: tokens.colors.atlasInk,
    borderRadius: tokens.radius.lg,
    padding: tokens.spacing.lg,
    gap: tokens.spacing.sm,
  },

  eyebrow: {
    fontSize: tokens.typography.small,
    fontWeight: '700',
    letterSpacing: 1,
    color: tokens.colors.luminousCyan,
  },

  pageTitle: {
    fontSize: tokens.typography.screenTitle,
    fontWeight: '700',
    color: tokens.colors.surface,
  },

  pageSubtitle: {
    fontSize: tokens.typography.secondary,
    lineHeight: 22,
    color: tokens.colors.surface,
    opacity: 0.8,
  },

  section: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.lg,
    padding: tokens.spacing.lg,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    gap: tokens.spacing.base,
  },

  sectionTitle: {
    fontSize: tokens.typography.sectionTitle,
    fontWeight: '700',
    color: tokens.colors.atlasInk,
  },

  sectionSubtitle: {
    fontSize: tokens.typography.secondary,
    lineHeight: 20,
    color: tokens.colors.textMuted,
    marginTop: -6,
  },

  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.spacing.sm,
  },

  chip: {
    paddingVertical: tokens.spacing.sm + 2,
    paddingHorizontal: tokens.spacing.base,
    borderRadius: 999,
    borderWidth: 1,
  },

  chipSelected: {
    backgroundColor: tokens.colors.electricBlue,
    borderColor: tokens.colors.electricBlue,
  },

  chipUnselected: {
    backgroundColor: tokens.colors.background,
    borderColor: tokens.colors.border,
  },

  chipText: {
    fontSize: tokens.typography.secondary,
    fontWeight: '600',
  },

  chipTextSelected: {
    color: tokens.colors.surface,
  },

  chipTextUnselected: {
    color: tokens.colors.atlasInk,
  },

  fieldGroup: {
    gap: tokens.spacing.sm,
  },

  label: {
    fontSize: tokens.typography.secondary,
    fontWeight: '600',
    color: tokens.colors.atlasInk,
  },

  input: {
    backgroundColor: tokens.colors.surface,
    borderWidth: tokens.layout.inputBorderWidth,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    paddingHorizontal: tokens.spacing.base,
    paddingVertical: tokens.spacing.md,
    fontSize: tokens.typography.body,
    color: tokens.colors.atlasInk,
  },

  textArea: {
    minHeight: 120,
    paddingTop: tokens.spacing.md,
  },

  locationMap: {
    width: '100%',
    height: 260,
    borderRadius: tokens.radius.md,
  },

  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.colors.background,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    padding: tokens.spacing.base,
    gap: tokens.spacing.base,
  },

  locationBeacon: {
    width: 18,
    height: 18,
    borderRadius: 999,
    backgroundColor: tokens.colors.beaconCore,
    borderWidth: 4,
    borderColor: tokens.colors.electricBlue,
    shadowColor: tokens.colors.electricBlue,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },

  locationInfo: {
    flex: 1,
    gap: tokens.spacing.xs,
  },

  locationTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.atlasInk,
  },

  locationMeta: {
    fontSize: tokens.typography.secondary,
    color: tokens.colors.textMuted,
  },

  buttonRow: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
  },

  secondaryButton: {
    flex: 1,
    minHeight: tokens.layout.minTouchTarget,
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.electricBlue,
    borderRadius: tokens.radius.md,
    paddingVertical: tokens.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryButtonText: {
    color: tokens.colors.actionTextBlue,
    fontWeight: '700',
    fontSize: tokens.typography.secondary,
  },

  mediaCard: {
    backgroundColor: tokens.colors.background,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    padding: tokens.spacing.base,
    gap: tokens.spacing.sm,
  },

  mediaTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.atlasInk,
  },

  mediaSubtitle: {
    fontSize: tokens.typography.secondary,
    lineHeight: 20,
    color: tokens.colors.textMuted,
  },

  primaryButton: {
    marginTop: tokens.spacing.xs,
    alignSelf: 'flex-start',
    backgroundColor: tokens.colors.electricBlue,
    borderRadius: tokens.radius.md,
    paddingVertical: tokens.spacing.md,
    paddingHorizontal: tokens.spacing.lg,
  },

  primaryButtonLarge: {
    backgroundColor: tokens.colors.electricBlue,
    borderRadius: tokens.radius.md,
    minHeight: tokens.layout.minTouchTarget,
    paddingVertical: tokens.spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
  },

  primaryButtonText: {
    color: tokens.colors.surface,
    fontWeight: '700',
    fontSize: tokens.typography.body,
  },

  footerActions: {
    marginTop: tokens.spacing.xs,
  },
  photoPreview: {
    width: 150,
    height: 150,
    borderRadius: tokens.radius.md,
  },
});
