import { ScrollView as RNScrollView, StyleSheet } from 'react-native';
import MemoryCard from '../../components/memory-card';
import { supabase } from '@/lib/supabase';
import { useEffect, useState } from 'react';
import { tokens } from '@/theme/token';

export default function ScrollView() {
  const [memories, setMemories] = useState<any[]>([]);

  useEffect(() => {
    async function loadMemories() {
      const { data: moments, error } = await supabase
        .from('moments')
        .select('id, user_id, title, description, created_at, type, place_name')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching memories:', error);
        return;
      }

      //attach media URLs to each memory
      const memoriesWithImages = await Promise.all(
        (moments ?? []).map(async (moment) => {
          const folderPath = `${moment.user_id}/${moment.id}`;

          const { data: files, error: fileError } = await supabase.storage
            .from('moment-media')
            .list(folderPath, { limit: 1 });

          if (fileError || !files?.length) {
            if (fileError)
              console.error(`Error fetching media for memory ${moment.id}:`, fileError);
            return { ...moment, mediaUrl: null };
          }

          // generate the public supabase URL for the image
          // grab the first file in the list
          const filePath = `${folderPath}/${files[0].name}`;

          const { data: signedData, error: signedError } = await supabase.storage
            .from('moment-media')
            .createSignedUrl(filePath, 3600);

          if (signedError) {
            console.error(signedError);
          }

          return {
            ...moment,
            mediaUrl: signedData?.signedUrl ?? null,
          };
        }),
      );

      setMemories(memoriesWithImages);
    }

    loadMemories();
  }, []);

  return (
    <>
      <RNScrollView style={styles.container} contentContainerStyle={styles.content}>
        {memories.map((moment) => (
          <MemoryCard key={moment.id} {...moment} />
        ))}
      </RNScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.colors.background,
  },

  content: {
    paddingVertical: tokens.spacing.md,
  },
});
