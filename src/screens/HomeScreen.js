import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, Image, StyleSheet, TextInput,
  TouchableOpacity, ActivityIndicator, RefreshControl, Alert, Modal, Dimensions,
} from 'react-native';
import { collection, query, orderBy, onSnapshot, doc } from 'firebase/firestore';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function HomeScreen({ navigation }) {
  const { maktabName, logout, user, isAdmin } = useAuth();
  const [uploads, setUploads] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [announcementImage, setAnnouncementImage] = useState('');
  const [previewItem, setPreviewItem] = useState(null);
  const [annPreview, setAnnPreview] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'uploads'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setUploads(items);
      setFiltered(items);
      setLoading(false);
      setRefreshing(false);
    });
    return unsub;
  }, []);

  // Live announcement listener
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'config', 'announcement'),
      (snap) => {
        setAnnouncement(snap.exists() ? (snap.data().text || '') : '');
        setAnnouncementImage(snap.exists() ? (snap.data().imageUrl || '') : '');
      },
      (error) => {
        console.log('Announcement fetch error:', error.message);
      }
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (search.trim() === '') {
      setFiltered(uploads);
    } else {
      setFiltered(
        uploads.filter((u) =>
          u.maktabName.toLowerCase().includes(search.toLowerCase())
        )
      );
    }
  }, [search, uploads]);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: logout },
    ]);
  };

  const handleDownload = async (item) => {
    setDownloading(true);
    try {
      // Download image to local cache first
      const filename = `naksha_${item.maktabName.replace(/\s+/g, '_')}_${Date.now()}.jpg`;
      const fileUri = FileSystem.cacheDirectory + filename;
      const downloadResult = await FileSystem.downloadAsync(item.imageUrl, fileUri);

      if (downloadResult.status !== 200) {
        throw new Error('Failed to download image.');
      }

      // Try to save directly to gallery
      let savedToGallery = false;
      try {
        const { status } = await MediaLibrary.requestPermissionsAsync();
        if (status === 'granted') {
          await MediaLibrary.saveToLibraryAsync(downloadResult.uri);
          savedToGallery = true;
          Alert.alert('Saved!', 'Image saved to your gallery.');
        }
      } catch (_) {
        // MediaLibrary not available (e.g. Expo Go) — fall through to share
      }

      // Fall back to share sheet if gallery save wasn't possible
      if (!savedToGallery) {
        const isAvailable = await Sharing.isAvailableAsync();
        if (isAvailable) {
          await Sharing.shareAsync(downloadResult.uri, {
            mimeType: 'image/jpeg',
            dialogTitle: `Save - ${item.maktabName}`,
            UTI: 'public.jpeg',
          });
        } else {
          Alert.alert('Not Supported', 'Saving is not supported on this device.');
        }
      }
    } catch (e) {
      Alert.alert('Download Failed', e.message);
    } finally {
      setDownloading(false);
    }
  };

  // Build rows: pairs of items; last row may have 1 (full-width)
  const buildRows = (items) => {
    const rows = [];
    for (let i = 0; i < items.length; i += 2) {
      rows.push(items.slice(i, i + 2));
    }
    return rows;
  };

  const CardItem = ({ item, fullWidth }) => (
    <View style={[styles.card, fullWidth ? styles.cardFull : styles.cardHalf]}>
      <View style={styles.cardHeader}>
        <Text style={[styles.maktabLabel, !fullWidth && styles.maktabLabelSmall]} numberOfLines={1}>
          {item.maktabName}
        </Text>
        <Text style={styles.dateLabel}>{formatDate(item.createdAt?.toDate())}</Text>
      </View>
      <View>
        <Image
          source={{ uri: item.imageUrl }}
          style={fullWidth ? styles.imageFull : styles.imageHalf}
          resizeMode="cover"
        />
        <TouchableOpacity style={styles.previewHint} onPress={() => setPreviewItem(item)}>
          <Text style={styles.previewHintText}>👁</Text>
        </TouchableOpacity>
      </View>
      {fullWidth && item.note ? <Text style={styles.note}>{item.note}</Text> : null}
      <TouchableOpacity style={styles.downloadBtn} onPress={() => handleDownload(item)}>
        <Text style={styles.downloadBtnText}>↗  {fullWidth ? 'Share / Save Image' : 'Share'}</Text>
      </TouchableOpacity>
    </View>
  );

  const renderRow = ({ item: row }) => {
    if (row.length === 1) {
      return <CardItem item={row[0]} fullWidth />;
    }
    return (
      <View style={styles.row}>
        <CardItem item={row[0]} fullWidth={false} />
        <CardItem item={row[1]} fullWidth={false} />
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1a5276" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>نقشہ ماہانہ</Text>
          <Text style={styles.headerSub}>{maktabName || 'Naksha Mahana Portal'}</Text>
        </View>
        <View style={styles.headerActions}>
          {user ? (
            // Logged-in user
            isAdmin ? (
              // Admin: show Admin Dashboard + Logout
              <>
                <TouchableOpacity
                  style={styles.uploadBtn}
                  onPress={() => navigation.navigate('AdminDashboard')}
                >
                  <Text style={styles.uploadBtnText}>Admin Dashboard</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
                  <Text style={styles.logoutText}>Logout</Text>
                </TouchableOpacity>
              </>
            ) : (
              // Maktab: show Upload + Logout
              <>
                <TouchableOpacity
                  style={styles.uploadBtn}
                  onPress={() => navigation.push('Upload')}
                >
                  <Text style={styles.uploadBtnText}>+ Upload</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
                  <Text style={styles.logoutText}>Logout</Text>
                </TouchableOpacity>
              </>
            )
          ) : (
            // Not logged in: show Login button
            <TouchableOpacity
              style={styles.uploadBtn}
              onPress={() => navigation.navigate('Login')}
            >
              <Text style={styles.uploadBtnText}>Maktab Login</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Announcement Card — above search, always visible */}
      <View style={[styles.announcementCard, !announcement && !announcementImage && styles.announcementCardEmpty]}>
        <View style={styles.announcementIconWrap}>
          <Text style={styles.announcementIcon}>📢</Text>
        </View>
        <View style={styles.announcementBody}>
          <Text style={styles.announcementTitle}>Announcement</Text>
          <Text style={[styles.announcementText, !announcement && styles.announcementTextEmpty]}>
            {announcement || 'No announcements at the moment.'}
          </Text>
          {announcementImage ? (
            <TouchableOpacity onPress={() => setAnnPreview(true)} activeOpacity={0.85}>
              <Image source={{ uri: announcementImage }} style={styles.announcementImage} resizeMode="cover" />
              <Text style={styles.announcementTapHint}>Tap to view full image</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Uploads Section */}
      <FlatList
        data={buildRows(filtered)}
        keyExtractor={(_, index) => index.toString()}
        renderItem={renderRow}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => setRefreshing(true)}
            colors={['#1a5276']}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>📋  Naksha Mahana Uploads</Text>
              <Text style={styles.sectionCount}>{filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}</Text>
            </View>
            <TextInput
              style={styles.searchBar}
              placeholder="🔍  Search by Maktab name..."
              value={search}
              onChangeText={setSearch}
              clearButtonMode="while-editing"
            />
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No uploads found.</Text>
          </View>
        }
      />

      {/* Announcement Image Full-screen Preview */}
      <Modal visible={annPreview} transparent animationType="fade" onRequestClose={() => setAnnPreview(false)}>
        <View style={styles.modalBg}>
          <TouchableOpacity style={styles.modalClose} onPress={() => setAnnPreview(false)}>
            <Text style={styles.modalCloseText}>✕ Close</Text>
          </TouchableOpacity>
          <Text style={[styles.modalMaktab, { color: '#f0c040' }]}>📢 Announcement</Text>
          {announcementImage ? (
            <Image source={{ uri: announcementImage }} style={styles.modalImage} resizeMode="contain" />
          ) : null}
          {announcement ? <Text style={[styles.modalDate, { color: '#ddd', marginTop: 10 }]}>{announcement}</Text> : null}
        </View>
      </Modal>

      {/* Full-screen Preview Modal */}
      <Modal visible={!!previewItem} transparent animationType="fade" onRequestClose={() => setPreviewItem(null)}>
        <View style={styles.modalBg}>
          <TouchableOpacity style={styles.modalClose} onPress={() => setPreviewItem(null)}>
            <Text style={styles.modalCloseText}>✕ Close</Text>
          </TouchableOpacity>
          {previewItem && (
            <>
              <Text style={styles.modalMaktab}>{previewItem.maktabName}</Text>
              <Text style={styles.modalDate}>{formatDate(previewItem.createdAt?.toDate())}</Text>
              <Image
                source={{ uri: previewItem.imageUrl }}
                style={styles.modalImage}
                resizeMode="contain"
              />
              {previewItem.note ? <Text style={styles.modalNote}>{previewItem.note}</Text> : null}
              <TouchableOpacity
                style={[styles.modalDownloadBtn, downloading && { opacity: 0.6 }]}
                onPress={() => handleDownload(previewItem)}
                disabled={downloading}
              >
                {downloading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.modalDownloadText}>↗  Share / Save to Gallery</Text>}
              </TouchableOpacity>
            </>
          )}
        </View>
      </Modal>
    </View>
  );
}

const formatDate = (date) => {
  if (!date) return '';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#d5dce6' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#1a5276',
    paddingTop: 50,
    paddingBottom: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  headerTitle: { fontSize: 22, color: '#fff', fontWeight: 'bold' },
  headerSub: { fontSize: 12, color: '#aed6f1', marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  uploadBtn: {
    backgroundColor: '#f39c12',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  uploadBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  logoutBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  logoutText: { color: '#fff', fontSize: 13 },
  searchBar: {
    marginHorizontal: 0,
    marginTop: 0,
    marginBottom: 10,
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#d5d8dc',
    elevation: 1,
  },
  announcementCard: {
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 6,
    backgroundColor: '#fef9e7',
    borderRadius: 14,
    borderLeftWidth: 5,
    borderLeftColor: '#f39c12',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    elevation: 3,
    shadowColor: '#f39c12',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  announcementCardEmpty: {
    backgroundColor: '#f8f9fa',
    borderLeftColor: '#ced4da',
    shadowColor: '#000',
    shadowOpacity: 0.04,
  },
  announcementIconWrap: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#fdebd0',
    justifyContent: 'center', alignItems: 'center',
    marginRight: 12,
  },
  announcementIcon: { fontSize: 20 },
  announcementBody: { flex: 1 },
  announcementTitle: { fontSize: 13, fontWeight: '700', color: '#b7770d', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  announcementText: { fontSize: 15, color: '#7d6608', lineHeight: 22, fontWeight: '500' },
  announcementTextEmpty: { color: '#aaa', fontStyle: 'italic', fontWeight: '400', fontSize: 14 },
  announcementImage: { width: '100%', height: 180, borderRadius: 8, marginTop: 8 },
  announcementTapHint: { fontSize: 11, color: '#b7770d', textAlign: 'right', marginTop: 3, fontStyle: 'italic' },
  sectionHeader: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    borderLeftWidth: 4,
    borderLeftColor: '#1a5276',
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1a5276' },
  sectionCount: { fontSize: 13, color: '#7f8c8d', fontWeight: '500' },
  list: { paddingHorizontal: 12, paddingBottom: 20 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  cardFull: { marginBottom: 8 },
  cardHalf: { flex: 1 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#eaf2ff',
  },
  maktabLabel: { fontSize: 14, fontWeight: '700', color: '#1a5276', flex: 1 },
  maktabLabelSmall: { fontSize: 11 },
  dateLabel: { fontSize: 10, color: '#7f8c8d', marginLeft: 4 },
  imageFull: { width: '100%', height: 240 },
  imageHalf: { width: '100%', height: 140 },
  previewHint: {
    position: 'absolute', bottom: 8, right: 10,
    backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  previewHintText: { color: '#fff', fontSize: 12 },
  note: { padding: 12, fontSize: 14, color: '#555' },
  downloadBtn: {
    margin: 10, marginTop: 4, backgroundColor: '#eaf2ff', borderRadius: 8,
    paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: '#aed6f1',
  },
  downloadBtnText: { color: '#1a5276', fontWeight: '600', fontSize: 14 },
  // Modal
  modalBg: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.93)',
    paddingTop: 50, paddingHorizontal: 16, paddingBottom: 30,
    alignItems: 'center',
  },
  modalClose: { alignSelf: 'flex-end', marginBottom: 8 },
  modalCloseText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  modalMaktab: { color: '#aed6f1', fontSize: 18, fontWeight: 'bold', marginBottom: 2 },
  modalDate: { color: '#aaa', fontSize: 13, marginBottom: 10 },
  modalImage: { width: SCREEN_WIDTH - 32, height: SCREEN_HEIGHT * 0.55, borderRadius: 10 },
  modalNote: { color: '#ddd', marginTop: 10, fontSize: 14, textAlign: 'center' },
  modalDownloadBtn: {
    marginTop: 16, backgroundColor: '#1a5276', borderRadius: 10,
    paddingVertical: 13, paddingHorizontal: 40, alignItems: 'center',
  },
  modalDownloadText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  empty: { alignItems: 'center', marginTop: 60 },
  emptyText: { color: '#999', fontSize: 16 },
});
