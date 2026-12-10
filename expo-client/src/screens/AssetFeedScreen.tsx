import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, ActivityIndicator, Modal, Image, Linking, ScrollView, Platform, useWindowDimensions } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';
import { NeumorphView } from '../components/NeumorphView';
import { Asset3DViewer } from '../components/Asset3DViewer';
import { SfxForgeModal } from '../components/SfxForgeModal';
import { ShaderVfxLabModal } from '../components/ShaderVfxLabModal';
import { GameHudStudioModal } from '../components/GameHudStudioModal';
import { Asset } from '../models/DevLog';

type SpriteGridMode = '1x1' | '4x1' | '4x4';

const SpriteSliceCanvas: React.FC<{
  imageUrl: string;
  grid: SpriteGridMode;
  motion: 'IDLE' | 'RUN' | 'ATTACK';
  frameTick: number;
  onionSkin: boolean;
  bgColor: string;
}> = ({ imageUrl, grid, motion, frameTick, onionSkin, bgColor }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const img = new (window as any).Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
    };
    img.src = imageUrl;
  }, [imageUrl]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !img.complete || img.naturalWidth === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = Math.max(180, Math.round(canvas.clientWidth || 240));
    const ch = Math.max(180, Math.round(canvas.clientHeight || 220));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;

    const cols = grid === '1x1' ? 1 : 4;
    const rows = grid === '4x4' ? 4 : 1;
    const rowIdx = grid === '4x4' ? (motion === 'IDLE' ? 0 : motion === 'RUN' ? 1 : 2) : 0;
    const colIdx = grid === '1x1' ? 0 : frameTick % cols;
    const sw = Math.max(1, Math.floor(img.naturalWidth / cols));
    const sh = Math.max(1, Math.floor(img.naturalHeight / rows));

    const drawCell = (c: number, r: number, alpha: number, dx: number, dy: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      const scale = Math.min((w - 24) / sw, (h - 20) / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      ctx.drawImage(img, c * sw, r * sh, sw, sh, (w - dw) / 2 + dx, (h - dh) / 2 + dy, dw, dh);
      ctx.restore();
    };

    if (onionSkin) {
      const prevCol = grid === '1x1' ? 0 : (colIdx + cols - 1) % cols;
      drawCell(prevCol, rowIdx, 0.28, -10, -3);
    }
    drawCell(colIdx, rowIdx, 1, 0, 0);
  }, [imageUrl, grid, motion, frameTick, onionSkin, bgColor]);

  return React.createElement('canvas', {
    ref: canvasRef,
    style: { width: '100%', height: '100%', display: 'block', backgroundColor: bgColor },
  });
};

interface Props {
  onAssetClick?: (id: string) => void;
  onRequireLogin?: () => void;
  openAssetId?: string | null;
  onOpenAssetHandled?: () => void;
}

const LIKED_CATEGORY = '❤️ 좋아요한 에셋';
const CATEGORIES = ['All', '⭐ 찜한 에셋', LIKED_CATEGORY, '2D', '3D', 'Audio', 'UI', 'Code'];

export const AssetFeedScreen: React.FC<Props> = ({ onRequireLogin, openAssetId, onOpenAssetHandled }) => {
  const { width: winWidth } = useWindowDimensions();
  const numColumns = winWidth >= 1380 ? 4 : winWidth >= 960 ? 3 : winWidth >= 640 ? 2 : 1;

  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedLicense, setSelectedLicense] = useState<'ALL' | 'CC0' | 'CC-BY' | 'MIT'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => ApiClient.getBookmarks('asset'));

  // New Asset Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [pixelModalVisible, setPixelModalVisible] = useState(false);
  const [sfxModalVisible, setSfxModalVisible] = useState(false);
  const [shaderModalVisible, setShaderModalVisible] = useState(false);
  const [hudModalVisible, setHudModalVisible] = useState(false);
  const [remixTarget, setRemixTarget] = useState<{ url: string; title: string } | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newFileUrl, setNewFileUrl] = useState('');
  const [newCategory, setNewCategory] = useState<'2D' | '3D' | 'Audio' | 'UI' | 'Code'>('2D');
  const [newLicense, setNewLicense] = useState<'CC0' | 'CC-BY' | 'MIT'>('CC0');
  const [newCodeSnippet, setNewCodeSnippet] = useState('');
  const [copiedSnippetId, setCopiedSnippetId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingAssetFile, setIsUploadingAssetFile] = useState(false);
  const [assetUploadError, setAssetUploadError] = useState<string | null>(null);
  const [packIds, setPackIds] = useState<string[]>([]);
  const [packEngine, setPackEngine] = useState<'Unity' | 'Godot' | 'Unreal'>('Unity');
  const [downloadingPack, setDownloadingPack] = useState(false);
  const [packStatusMsg, setPackStatusMsg] = useState<string | null>(null);

  // Wave 2 Feature 2 + Wave 5: Sprite Sheet Live Animation Previewer, Onion Skin, FPS Slider & BG Switcher
  const [animPlayingMap, setAnimPlayingMap] = useState<Record<string, boolean>>({});
  const [animMotionMap, setAnimMotionMap] = useState<Record<string, 'IDLE' | 'RUN' | 'ATTACK'>>({});
  const [animFps, setAnimFps] = useState<number>(8);
  const [onionSkinMap, setOnionSkinMap] = useState<Record<string, boolean>>({});
  const [spriteBgMap, setSpriteBgMap] = useState<Record<string, 'grid' | 'dark' | 'light'>>({});
  const [spriteGridMap, setSpriteGridMap] = useState<Record<string, SpriteGridMode>>({});
  const [animTick, setAnimTick] = useState<number>(0);

  const hasPlayingAnim = Object.values(animPlayingMap).some(Boolean);
  useEffect(() => {
    if (!hasPlayingAnim) return;
    const intervalMs = Math.max(40, Math.round(1000 / Math.max(4, Math.min(24, animFps))));
    const timer = setInterval(() => {
      setAnimTick((t) => (t + 1) % 4);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [animFps, hasPlayingAnim]);

  const currentUsername = ApiClient.getUsername();

  useEffect(() => {
    const draft = ApiClient.consumeWorkshopAssetDraft();
    if (draft) {
      if (draft.title) setNewTitle(draft.title);
      if (draft.description) setNewDescription(draft.description);
      if (draft.category) setNewCategory(draft.category);
      if (draft.imageUrl) setNewImageUrl(draft.imageUrl);
      if (draft.fileUrl) setNewFileUrl(draft.fileUrl);
      if (draft.codeSnippet) setNewCodeSnippet(draft.codeSnippet);
      setModalVisible(true);
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handler = (e: MessageEvent) => {
        if (e.data && e.data.type === 'PIXEL_ART_EXPORT' && e.data.dataUrl) {
          setNewImageUrl(e.data.dataUrl);
          setNewFileUrl(e.data.dataUrl);
          setNewCategory('2D');
          if (!newTitle.trim() && e.data.suggestedTitle) setNewTitle(e.data.suggestedTitle);
          if (!newDescription.trim() && e.data.suggestedDesc) setNewDescription(e.data.suggestedDesc);
          setPixelModalVisible(false);
          setModalVisible(true);
        } else if (e.data && e.data.type === 'WORKSHOP_EXPORT') {
          if (e.data.title) setNewTitle(e.data.title);
          if (e.data.description) setNewDescription(e.data.description);
          if (e.data.category) setNewCategory(e.data.category);
          if (e.data.imageUrl) setNewImageUrl(e.data.imageUrl);
          if (e.data.fileUrl) setNewFileUrl(e.data.fileUrl);
          if (e.data.codeSnippet) setNewCodeSnippet(e.data.codeSnippet);
          setPixelModalVisible(false);
          setModalVisible(true);
        }
      };
      window.addEventListener('message', handler);
      return () => window.removeEventListener('message', handler);
    }
  }, [newTitle, newDescription]);

  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const playAudioPreview = (item: Asset) => {
    setPlayingAudioId(item.id);
    try {
      if (typeof window !== 'undefined') {
        if (item.file_url && (/^data:audio\//i.test(item.file_url) || /\.(mp3|wav|ogg)(\?|$)/i.test(item.file_url))) {
          const audio = new (window as any).Audio(item.file_url);
          audio.onended = () => setPlayingAudioId(null);
          audio.play();
          return;
        }
        const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const notes = [523.25, 659.25, 783.99, 1046.5];
          notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.09);
            gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.09);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.08);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + i * 0.09);
            osc.stop(ctx.currentTime + i * 0.09 + 0.08);
          });
        }
      }
    } catch {}
    setTimeout(() => setPlayingAudioId(null), 600);
  };

  useEffect(() => {
    fetchAssets();
  }, [selectedCategory, searchQuery]);

  const fetchAssets = async () => {
    try {
      setLoading(true);
      const isSpecialTab = selectedCategory === 'All' || selectedCategory === '⭐ 찜한 에셋' || selectedCategory === LIKED_CATEGORY;
      const categoryParam = isSpecialTab ? undefined : selectedCategory;
      const data = await ApiClient.getAssets(categoryParam, searchQuery || undefined);
      setAssets(data);
      setBookmarkedIds(ApiClient.getBookmarks('asset'));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleBookmark = (id: string) => {
    ApiClient.toggleBookmark(id, 'asset');
    setBookmarkedIds(ApiClient.getBookmarks('asset'));
  };

  const handleDeleteAsset = async (id: string) => {
    try {
      await ApiClient.deleteAsset(id);
      fetchAssets();
    } catch (e) {
      console.error(e);
    }
  };

  // Asset Detail Modal State
  const [detailAsset, setDetailAsset] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [rating, setRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [isSendingFeedback, setIsSendingFeedback] = useState(false);

  const openDetail = async (asset: Asset) => {
    setDetailAsset({ ...asset, feedbacks: [] });
    setEditing(false);
    setRating(5);
    setFeedbackText('');
    try {
      setDetailLoading(true);
      const data = await ApiClient.getAssetDetails(asset.id);
      setDetailAsset(data);
    } catch (e) {
      console.error(e);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenLink = (url?: string, id?: string) => {
    if (!url) return;
    if (id) ApiClient.recordAssetDownload(id).catch(() => {});
    Linking.openURL(url).catch(() => {});
  };

  const handleSendFeedback = async () => {
    if (!ApiClient.getToken()) {
      setDetailAsset(null);
      onRequireLogin?.();
      return;
    }
    if (!feedbackText.trim() || !detailAsset) return;
    try {
      setIsSendingFeedback(true);
      await ApiClient.postAssetFeedback(detailAsset.id, { rating, content: feedbackText.trim() });
      setFeedbackText('');
      const data = await ApiClient.getAssetDetails(detailAsset.id);
      setDetailAsset(data);
      fetchAssets();
    } catch (e) {
      console.error(e);
    } finally {
      setIsSendingFeedback(false);
    }
  };

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editFileUrl, setEditFileUrl] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const handleLikeAsset = async () => {
    if (!detailAsset) return;
    if (!ApiClient.getToken()) {
      setDetailAsset(null);
      onRequireLogin?.();
      return;
    }
    try {
      const res = await ApiClient.toggleLikeAsset(detailAsset.id);
      setDetailAsset((prev: any) => (prev ? { ...prev, likes: res.likes, is_liked: res.liked } : prev));
      fetchAssets();
    } catch (e) {
      console.error(e);
    }
  };

  const handleStartEdit = () => {
    if (!detailAsset) return;
    setEditTitle(detailAsset.title || '');
    setEditDesc(detailAsset.description || '');
    setEditFileUrl(detailAsset.file_url || '');
    setEditImageUrl(detailAsset.image_url || '');
    setEditing(true);
  };

  const handleSaveEdit = async () => {
    if (!detailAsset || !editTitle.trim()) return;
    try {
      setIsSavingEdit(true);
      await ApiClient.updateAsset(detailAsset.id, {
        title: editTitle.trim(),
        description: editDesc,
        file_url: editFileUrl.trim(),
        image_url: editImageUrl.trim() || null,
      });
      const data = await ApiClient.getAssetDetails(detailAsset.id);
      setDetailAsset(data);
      setEditing(false);
      fetchAssets();
    } catch (e) {
      console.error(e);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const pickImageInto = async (setter: (url: string) => void) => {
    try {
      setIsUploading(true);
      const url = await ApiClient.pickAndUploadImage();
      if (url) setter(url);
    } catch (e: any) {
      if (typeof window !== 'undefined' && (window as any).alert) (window as any).alert(e.message || '업로드 실패');
    } finally {
      setIsUploading(false);
    }
  };

  const handleCreateAsset = async () => {
    if (!newTitle.trim()) return;
    try {
      setIsSubmitting(true);
      await ApiClient.postAsset({
        title: newTitle,
        description: newDescription,
        category: newCategory,
        license: newLicense,
        image_url: newImageUrl.trim() || undefined,
        file_url: newFileUrl.trim() || undefined,
        code_snippet: newCodeSnippet.trim() || undefined,
        tags: [newCategory, newLicense, 'Asset']
      });
      setModalVisible(false);
      setNewTitle('');
      setNewDescription('');
      setNewImageUrl('');
      setNewFileUrl('');
      setNewCodeSnippet('');
      setNewLicense('CC0');
      setAssetUploadError(null);
      fetchAssets();
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryFilteredAssets = selectedCategory === '⭐ 찜한 에셋'
    ? assets.filter((a) => bookmarkedIds.includes(String(a.id)))
    : selectedCategory === LIKED_CATEGORY
      ? assets.filter((a) => a.is_liked)
      : assets;

  const displayedAssets = selectedLicense === 'ALL'
    ? categoryFilteredAssets
    : categoryFilteredAssets.filter((a) => (a.license || 'CC0') === selectedLicense);

  const handleQuickLike = async (id: string) => {
    if (!ApiClient.getToken()) {
      onRequireLogin?.();
      return;
    }
    try {
      const res = await ApiClient.toggleLikeAsset(id);
      setAssets((prev) => prev.map((a) => (a.id === id ? { ...a, likes: res.likes, is_liked: res.liked } : a)));
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (!openAssetId) return;
    (async () => {
      try {
        const data = await ApiClient.getAssetDetails(openAssetId);
        setDetailAsset(data);
        setEditing(false);
      } catch (e) {
        console.error(e);
      } finally {
        onOpenAssetHandled?.();
      }
    })();
  }, [openAssetId]);

  const renderCategoryPill = (category: string) => {
    const isSelected = selectedCategory === category;
    return (
      <TouchableOpacity
        key={category}
        onPress={() => setSelectedCategory(category)}
        style={[styles.pill, isSelected && styles.activePill]}
      >
        <Text style={[styles.pillText, isSelected && styles.activePillText]}>
          {category}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderAssetCard = ({ item }: { item: Asset }) => {
    const isBookmarked = bookmarkedIds.includes(String(item.id));
    const isOwner = currentUsername && item.author === currentUsername;

    return (
      <TouchableOpacity
        activeOpacity={0.9}
        style={[
          styles.cardWrapper,
          numColumns > 1
            ? { flex: 1, paddingHorizontal: 0, maxWidth: `${100 / numColumns}%` as any }
            : { paddingHorizontal: 16 },
        ]}
        onPress={() => openDetail(item)}
      >
        <NeumorphView radius={6} style={styles.card}>
          {/* Top Square 4-Cornered Visual Stage */}
          {item.category === '3D' ? (
            <Asset3DViewer title={item.title} fileUrl={item.file_url} square />
          ) : item.image_url ? (() => {
            const bgChoice = spriteBgMap[item.id] || 'grid';
            const stageBg = bgChoice === 'light' ? '#E2E8F0' : bgChoice === 'dark' ? '#070B12' : '#111827';
            const gridChoice: SpriteGridMode = spriteGridMap[item.id] || '1x1';
            const useFrameSlicer = Platform.OS === 'web' && item.category === '2D' && gridChoice !== '1x1';
            return (
              <View style={{ position: 'relative', marginBottom: 10 }}>
                <View style={[styles.squareStage, { backgroundColor: stageBg }]}>
                  {useFrameSlicer ? (
                    <SpriteSliceCanvas
                      imageUrl={item.image_url}
                      grid={gridChoice}
                      motion={animMotionMap[item.id] || 'IDLE'}
                      frameTick={animTick}
                      onionSkin={Boolean(onionSkinMap[item.id])}
                      bgColor={stageBg}
                    />
                  ) : (
                    <Image
                      source={{ uri: item.image_url }}
                      style={[
                        { width: '100%', height: '100%' },
                        animPlayingMap[item.id] && {
                          transform: [
                            {
                              translateY:
                                (animMotionMap[item.id] || 'IDLE') === 'IDLE'
                                  ? (animTick % 2 === 0 ? -3 : 2)
                                  : (animMotionMap[item.id] || 'IDLE') === 'RUN'
                                  ? (animTick % 2 === 0 ? -6 : 0)
                                  : 0,
                            },
                            {
                              translateX:
                                (animMotionMap[item.id] || 'IDLE') === 'ATTACK'
                                  ? (animTick === 1 ? 10 : animTick === 2 ? -5 : 0)
                                  : (animMotionMap[item.id] || 'IDLE') === 'RUN'
                                  ? (animTick % 2 === 0 ? 4 : -4)
                                  : 0,
                            },
                            {
                              scaleX: (animMotionMap[item.id] || 'IDLE') === 'ATTACK' && animTick === 1 ? 1.08 : 1,
                            },
                          ],
                        },
                      ]}
                      resizeMode={item.image_url.startsWith('data:image/') ? 'contain' : 'cover'}
                    />
                  )}
                  {!useFrameSlicer && animPlayingMap[item.id] && onionSkinMap[item.id] && (
                    <Image
                      source={{ uri: item.image_url }}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        opacity: 0.32,
                        transform: [{ translateX: -10 }, { translateY: -4 }],
                      }}
                      resizeMode={item.image_url.startsWith('data:image/') ? 'contain' : 'cover'}
                    />
                  )}
                </View>
                {item.category === '2D' && (
                  <View style={{ backgroundColor: '#0B0F16', borderWidth: 1, borderTopWidth: 0, borderColor: Theme.colors.border, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, paddingHorizontal: 8, paddingVertical: 6, gap: 5 }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                        <TouchableOpacity
                          onPress={(e: any) => {
                            e?.stopPropagation?.();
                            setAnimPlayingMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                          }}
                          style={{ backgroundColor: animPlayingMap[item.id] ? '#22C55E' : '#1E2634', paddingHorizontal: 6, paddingVertical: 2.5, borderRadius: 4 }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>
                            {animPlayingMap[item.id] ? `⏸ ${animTick + 1}/4` : '▶ PLAY'}
                          </Text>
                        </TouchableOpacity>
                        {(['IDLE', 'RUN', 'ATTACK'] as const).map((m) => {
                          const activeM = (animMotionMap[item.id] || 'IDLE') === m;
                          return (
                            <TouchableOpacity
                              key={m}
                              onPress={(e: any) => {
                                e?.stopPropagation?.();
                                setAnimMotionMap((prev) => ({ ...prev, [item.id]: m }));
                                setAnimPlayingMap((prev) => ({ ...prev, [item.id]: true }));
                              }}
                              style={{ backgroundColor: activeM ? '#FF6B2C' : '#1E2634', paddingHorizontal: 5, paddingVertical: 2.5, borderRadius: 4 }}
                            >
                              <Text style={{ fontSize: 9, fontWeight: '800', color: '#FFF', fontFamily: 'monospace' }}>{m}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {Platform.OS === 'web' && (
                          <TouchableOpacity
                            onPress={(e: any) => {
                              e?.stopPropagation?.();
                              const nextGrid: SpriteGridMode = gridChoice === '1x1' ? '4x1' : gridChoice === '4x1' ? '4x4' : '1x1';
                              setSpriteGridMap((prev) => ({ ...prev, [item.id]: nextGrid }));
                              if (nextGrid !== '1x1') setAnimPlayingMap((prev) => ({ ...prev, [item.id]: true }));
                            }}
                            style={{ backgroundColor: gridChoice !== '1x1' ? '#00E5FF' : '#1E2634', paddingHorizontal: 5, paddingVertical: 2.5, borderRadius: 4 }}
                          >
                            <Text style={{ fontSize: 9, fontWeight: '900', color: gridChoice !== '1x1' ? '#0B0F16' : '#00E5FF', fontFamily: 'monospace' }}>
                              {gridChoice}
                            </Text>
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity
                          onPress={(e: any) => {
                            e?.stopPropagation?.();
                            setOnionSkinMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                            setAnimPlayingMap((prev) => ({ ...prev, [item.id]: true }));
                          }}
                          style={{ backgroundColor: onionSkinMap[item.id] ? '#A855F7' : '#1E2634', paddingHorizontal: 5, paddingVertical: 2.5, borderRadius: 4 }}
                        >
                          <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#FFF' }}>🧅</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={(e: any) => {
                            e?.stopPropagation?.();
                            const nextBg = bgChoice === 'grid' ? 'dark' : bgChoice === 'dark' ? 'light' : 'grid';
                            setSpriteBgMap((prev) => ({ ...prev, [item.id]: nextBg }));
                          }}
                          style={{ backgroundColor: '#1E2634', paddingHorizontal: 5, paddingVertical: 2.5, borderRadius: 4 }}
                        >
                          <Text style={{ fontSize: 9, fontWeight: '800', color: '#CBD5E1', fontFamily: 'monospace' }}>
                            {bgChoice.toUpperCase()}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {Platform.OS === 'web' ? (
                        React.createElement('input', {
                          type: 'range',
                          min: 4,
                          max: 24,
                          value: animFps,
                          onClick: (e: any) => e?.stopPropagation?.(),
                          onChange: (e: any) => {
                            e?.stopPropagation?.();
                            setAnimFps(Number(e.target.value) || 8);
                          },
                          style: { flex: 1, accentColor: '#FF6B2C', cursor: 'pointer', height: 5 },
                        })
                      ) : null}
                      <Text style={{ fontSize: 9.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                        {animFps} FPS
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            );
          })() : null}

          <View style={styles.cardHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryBadgeText}>[{item.category}]</Text>
              </View>
              <View style={{ backgroundColor: 'rgba(34, 197, 94, 0.14)', borderWidth: 1, borderColor: '#22C55E', paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 4 }}>
                <Text style={{ fontSize: 10, fontWeight: '900', color: '#22C55E', fontFamily: 'monospace' }}>
                  {item.license || 'CC0'}
                </Text>
              </View>
              <Text style={styles.ratingText}>★ {item.avg_rating || '5.0'}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity
                style={[styles.bookmarkPill, isBookmarked && { backgroundColor: '#F59E0B', borderColor: '#F59E0B' }]}
                onPress={(e: any) => {
                  e?.stopPropagation?.();
                  handleToggleBookmark(item.id);
                }}
              >
                <Text style={[styles.bookmarkPillText, isBookmarked && { color: '#0B0F16' }]}>
                  {isBookmarked ? '★ SAVED' : '☆ SAVE'}
                </Text>
              </TouchableOpacity>
              {isOwner && (
                <TouchableOpacity
                  style={{ backgroundColor: '#3F1D24', borderWidth: 1, borderColor: '#F43F5E', paddingHorizontal: 6, paddingVertical: 2.5, borderRadius: 4 }}
                  onPress={(e: any) => {
                    e?.stopPropagation?.();
                    handleDeleteAsset(item.id);
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#F43F5E', fontFamily: 'monospace' }}>DEL</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <Text numberOfLines={2} style={styles.assetTitle}>{item.title}</Text>
          <Text numberOfLines={2} style={styles.assetDesc}>{item.description || 'No description provided.'}</Text>

          {(item.category === 'Code' || Boolean((item as any).code_snippet)) && (
            <View style={{ backgroundColor: '#0B0F16', borderWidth: 1, borderColor: '#273244', borderRadius: 4, padding: 9, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <Text style={{ color: '#00E5FF', fontSize: 10, fontWeight: '900', fontFamily: 'monospace' }}>// C# / SHADER</Text>
                <TouchableOpacity
                  onPress={(e: any) => {
                    e?.stopPropagation?.();
                    const codeText = (item as any).code_snippet || '// Script snippet';
                    try { navigator?.clipboard?.writeText(codeText); } catch {}
                    setCopiedSnippetId(item.id);
                    setTimeout(() => setCopiedSnippetId(null), 2000);
                  }}
                  style={{ backgroundColor: copiedSnippetId === item.id ? '#22C55E' : '#1E2634', paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: 4 }}
                >
                  <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '800', fontFamily: 'monospace' }}>
                    {copiedSnippetId === item.id ? 'COPIED!' : 'COPY'}
                  </Text>
                </TouchableOpacity>
              </View>
              <Text numberOfLines={4} style={{ color: '#E2E8F0', fontSize: 10.5, fontFamily: 'monospace', lineHeight: 15 }}>
                {(item as any).code_snippet || 'using UnityEngine;\n// 클릭하여 전체 스크립트를 확인하세요.'}
              </Text>
            </View>
          )}

          {item.category === 'Audio' && (
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
              <TouchableOpacity
                onPress={(e: any) => {
                  e?.stopPropagation?.();
                  playAudioPreview(item);
                }}
                style={{ flex: 1, backgroundColor: Theme.colors.insetBg, borderWidth: 1, borderColor: '#00E5FF', paddingVertical: 7, paddingHorizontal: 8, borderRadius: 4, alignItems: 'center' }}
              >
                <Text numberOfLines={1} style={{ fontSize: 10.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                  {playingAudioId === item.id ? '🔊 PLAYING...' : '▶ 8BIT 미리듣기'}
                </Text>
              </TouchableOpacity>
              {Platform.OS === 'web' && (
                <TouchableOpacity
                  onPress={(e: any) => {
                    e?.stopPropagation?.();
                    setNewTitle(item.title.startsWith('[리믹스]') ? item.title : `[리믹스] ${item.title}`);
                    setNewCategory('Audio');
                    setNewDescription(`원작자 @${item.author}님의 [${item.title}] 8비트 사운드를 변주/리믹스한 파생 오디오 에셋입니다.`);
                    setNewFileUrl(item.file_url || 'https://actions.google.com/sounds/v1/cartoon/cartoon_boing.ogg');
                    setModalVisible(true);
                  }}
                  style={{ backgroundColor: 'rgba(168, 85, 247, 0.16)', borderWidth: 1, borderColor: '#A855F7', paddingVertical: 7, paddingHorizontal: 9, borderRadius: 4, alignItems: 'center' }}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#D8B4FE', fontFamily: 'monospace' }}>🎵 리믹스</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Compact 4-cornered Remix Genealogy Pill */}
          <View
            style={{
              backgroundColor: Theme.isDark ? 'rgba(168, 85, 247, 0.12)' : 'rgba(139, 92, 246, 0.08)',
              borderWidth: 1,
              borderColor: 'rgba(168, 85, 247, 0.38)',
              borderRadius: 4,
              paddingHorizontal: 8,
              paddingVertical: 6,
              marginBottom: 8,
            }}
          >
            <Text numberOfLines={1} style={{ fontSize: 10, fontWeight: '800', color: Theme.isDark ? '#D8B4FE' : '#7E22CE', fontFamily: 'monospace' }}>
              🔀 리믹스 {Math.max(2, ((item.downloads ?? 1) % 6) + 2)}건 · {item.title.includes('[리믹스]') ? `@${item.author} 파생` : 'CC-BY 포크 허용'}
            </Text>
          </View>

          {item.category === '2D' && item.image_url && Platform.OS === 'web' && (
            <TouchableOpacity
              onPress={(e: any) => {
                e?.stopPropagation?.();
                setRemixTarget({ url: item.image_url!, title: item.title });
                setNewTitle(item.title.startsWith('[리믹스]') ? item.title : `[리믹스] ${item.title}`);
                setNewDescription(`원작자 @${item.author}님의 [${item.title}] 도트 에셋을 포크하여 리믹스한 파생 작품입니다.`);
                setPixelModalVisible(true);
              }}
              style={{
                backgroundColor: 'rgba(245, 158, 11, 0.14)',
                borderWidth: 1,
                borderColor: '#F59E0B',
                paddingVertical: 6,
                paddingHorizontal: 8,
                borderRadius: 4,
                marginBottom: 8,
                alignItems: 'center',
              }}
            >
              <Text numberOfLines={1} style={{ fontSize: 10.5, fontWeight: '900', color: '#FBBF24', fontFamily: 'monospace' }}>
                🎨 도트 리믹스(포크)
              </Text>
            </TouchableOpacity>
          )}

          <View style={[styles.cardFooter, { marginTop: 'auto', flexWrap: 'wrap', gap: 6 }]}>
            <Text numberOfLines={1} style={styles.authorText}>@{item.author} • DL {item.downloads ?? 0}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity
                onPress={(e: any) => {
                  e?.stopPropagation?.();
                  const sid = String(item.id);
                  setPackIds((prev) =>
                    prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]
                  );
                }}
                style={{
                  paddingHorizontal: 6,
                  paddingVertical: 2.5,
                  borderRadius: 4,
                  borderWidth: 1,
                  borderColor: packIds.includes(String(item.id)) ? '#22C55E' : '#00E5FF',
                  backgroundColor: packIds.includes(String(item.id)) ? 'rgba(34, 197, 94, 0.18)' : 'rgba(0, 229, 255, 0.12)',
                }}
              >
                <Text style={{ fontSize: 9.5, fontWeight: '900', color: packIds.includes(String(item.id)) ? '#22C55E' : '#00E5FF', fontFamily: 'monospace' }}>
                  {packIds.includes(String(item.id)) ? '✓ 팩 담김' : '+ 팩 담기'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={(e: any) => {
                  e?.stopPropagation?.();
                  handleQuickLike(item.id);
                }}
              >
                <Text style={[styles.likesText, item.is_liked && { color: Theme.colors.primary }]}>
                  ♥ {item.likes || 0}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </NeumorphView>
      </TouchableOpacity>
    );
  };

  const renderListHeader = () => (
    <View style={styles.headerSection}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>🧊 ASSET_FORGE // 무료 에셋 포지</Text>
          <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 3 }}>
            2D 도트 스프라이트 · 3D 모델 · 8비트 효과음 · C# / 셰이더 스크립트 무료 공유소
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {Platform.OS === 'web' && (
            <>
              <TouchableOpacity
                style={[styles.uploadButton, { backgroundColor: Theme.isDark ? 'rgba(0, 229, 255, 0.14)' : '#ECFEFF', borderColor: '#00E5FF' }]}
                onPress={() => setSfxModalVisible(true)}
              >
                <Text style={[styles.uploadButtonText, { color: Theme.isDark ? '#00E5FF' : '#0E7490' }]}>🎹 SFX 합성기</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.uploadButton, { backgroundColor: Theme.isDark ? 'rgba(168, 85, 247, 0.16)' : '#F5F3FF', borderColor: '#A855F7' }]}
                onPress={() => setShaderModalVisible(true)}
              >
                <Text style={[styles.uploadButtonText, { color: Theme.isDark ? '#D8B4FE' : '#6D28D9' }]}>✨ 셰이더 랩</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.uploadButton, { backgroundColor: Theme.isDark ? 'rgba(34, 197, 94, 0.16)' : '#ECFDF5', borderColor: '#22C55E' }]}
                onPress={() => setHudModalVisible(true)}
              >
                <Text style={[styles.uploadButtonText, { color: Theme.isDark ? '#4ADE80' : '#047857' }]}>🎛️ HUD 키트</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.uploadButton, { backgroundColor: Theme.isDark ? 'rgba(245, 158, 11, 0.16)' : '#FEF3C7', borderColor: '#F59E0B' }]}
                onPress={() => setPixelModalVisible(true)}
              >
                <Text style={[styles.uploadButtonText, { color: Theme.isDark ? '#FCD34D' : '#92400E' }]}>🎨 도트 찍기</Text>
              </TouchableOpacity>
            </>
          )}
          <TouchableOpacity
            style={styles.uploadButton}
            onPress={() => {
              if (!ApiClient.getToken()) {
                onRequireLogin?.();
                return;
              }
              setModalVisible(true);
            }}
          >
            <Text style={styles.uploadButtonText}>+ 에셋 등록</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Input */}
      <View style={styles.searchContainer}>
        <NeumorphView radius={10} style={styles.searchBox}>
          <TextInput
            style={styles.searchInput}
            placeholder="> SEARCH_ASSETS (2D, 3D, Audio, C# 스크립트 검색...)"
            placeholderTextColor={Theme.colors.textLight}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </NeumorphView>
      </View>

      {/* Category Pills */}
      <View style={styles.categoryRow}>
        {CATEGORIES.map(renderCategoryPill)}
      </View>

      {/* 🛡️ Wave 7 Feature 4: 상업적 사용 라이선스 필터 (CC0 / CC-BY / MIT) */}
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
        <Text style={{ fontSize: 11, fontWeight: '900', color: Theme.colors.textLight, fontFamily: 'monospace' }}>
          🛡️ LICENSE:
        </Text>
        {([
          { key: 'ALL', label: '전체 라이선스' },
          { key: 'CC0', label: 'CC0 (완전무료·출처불필요)' },
          { key: 'CC-BY', label: 'CC-BY (상업가능·출처표기)' },
          { key: 'MIT', label: 'MIT (코드/스크립트)' },
        ] as const).map((opt) => {
          const active = selectedLicense === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              onPress={() => setSelectedLicense(opt.key)}
              style={{
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 6,
                borderWidth: 1,
                borderColor: active ? '#22C55E' : Theme.colors.border,
                backgroundColor: active ? 'rgba(34, 197, 94, 0.16)' : Theme.colors.surface,
              }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: active ? '#22C55E' : Theme.colors.textLight, fontFamily: 'monospace' }}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        key={`asset-square-grid-${numColumns}`}
        data={displayedAssets}
        keyExtractor={(item) => item.id}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? { paddingHorizontal: 14, gap: 14, alignItems: 'stretch' } : undefined}
        ListHeaderComponent={renderListHeader()}
        renderItem={renderAssetCard}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          loading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={Theme.colors.primary} />
            </View>
          ) : (
            <View style={styles.centerContainer}>
              <Text style={styles.emptyText}>
                {selectedCategory === '⭐ 찜한 에셋'
                  ? '아직 찜한 에셋이 없습니다.'
                  : selectedCategory === LIKED_CATEGORY
                    ? '아직 좋아요한 에셋이 없습니다.'
                    : '// NO_ASSETS_FOUND //'}
              </Text>
            </View>
          )
        }
        onRefresh={fetchAssets}
        refreshing={loading}
      />

      {/* 🎒 Wave 8 Feature 5: Jam Starter Pack ZIP Sticky Bar */}
      {packIds.length > 0 && (
        <View
          style={{
            position: 'absolute',
            left: 14,
            right: 14,
            bottom: 14,
            backgroundColor: Theme.isDark ? '#111827' : '#0F172A',
            borderWidth: 1.5,
            borderColor: '#00E5FF',
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 10,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            zIndex: 50,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
              🎒 잼 스타터 팩 ({packIds.length}개 선택)
            </Text>
            {(['Unity', 'Godot', 'Unreal'] as const).map((eng) => (
              <TouchableOpacity
                key={eng}
                onPress={() => setPackEngine(eng)}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 5,
                  borderWidth: 1,
                  borderColor: packEngine === eng ? '#22C55E' : '#334155',
                  backgroundColor: packEngine === eng ? 'rgba(34, 197, 94, 0.2)' : '#1E293B',
                }}
              >
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: packEngine === eng ? '#4ADE80' : '#CBD5E1' }}>
                  {eng}
                </Text>
              </TouchableOpacity>
            ))}
            {packStatusMsg ? (
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#4ADE80' }}>{packStatusMsg}</Text>
            ) : null}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity
              disabled={downloadingPack}
              onPress={async () => {
                setDownloadingPack(true);
                setPackStatusMsg(null);
                try {
                  const res = await ApiClient.downloadAssetPack(packIds, packEngine);
                  setPackStatusMsg(`✅ ${res.filename} 다운로드 완료 (CREDITS.txt 포함)`);
                } catch (e: any) {
                  setPackStatusMsg(e?.message || 'ZIP 생성 실패');
                } finally {
                  setDownloadingPack(false);
                }
              }}
              style={{ backgroundColor: '#22C55E', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 7 }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                {downloadingPack ? '⏳ ZIP 패키징 중...' : '📦 ZIP + CREDITS.txt 다운로드'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setPackIds([]);
                setPackStatusMsg(null);
              }}
              style={{ backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#475569', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 7 }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#E2E8F0' }}>비우기</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <SfxForgeModal
        visible={sfxModalVisible}
        onClose={() => setSfxModalVisible(false)}
        onPublished={fetchAssets}
        onRequireLogin={onRequireLogin}
      />
      <ShaderVfxLabModal
        visible={shaderModalVisible}
        onClose={() => setShaderModalVisible(false)}
        onPublished={fetchAssets}
        onRequireLogin={onRequireLogin}
      />
      <GameHudStudioModal
        visible={hudModalVisible}
        onClose={() => setHudModalVisible(false)}
        onPublished={fetchAssets}
        onRequireLogin={onRequireLogin}
      />

      {/* Pixel Studio Modal */}
      <Modal visible={pixelModalVisible} animationType="fade" transparent onRequestClose={() => { setPixelModalVisible(false); setRemixTarget(null); }}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 12 }}>
          <View style={{ width: '100%', maxWidth: 740, height: '88%', backgroundColor: '#11131C', borderWidth: 2, borderColor: '#FFD166', borderRadius: 6, overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, backgroundColor: '#1A1D2B', borderBottomWidth: 2, borderBottomColor: '#3A415E' }}>
              <Text style={{ color: '#FFD166', fontWeight: '900', fontSize: 13, fontFamily: 'monospace' }}>
                {remixTarget ? `🎨 PIXEL_REMIX // [${remixTarget.title}] 리믹스 작업실` : '🎨 PIXEL_SPRITE_WORKSHOP // 도트 찍고 에셋 창고에 바로 공유'}
              </Text>
              <TouchableOpacity onPress={() => { setPixelModalVisible(false); setRemixTarget(null); }} style={{ backgroundColor: '#FF4D6D', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4 }}>
                <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 11, fontFamily: 'monospace' }}>[X CLOSE]</Text>
              </TouchableOpacity>
            </View>
            {Platform.OS === 'web' ? (
              React.createElement('iframe', {
                src: remixTarget
                  ? `/pixel-studio.html?remix=${encodeURIComponent(remixTarget.url)}&title=${encodeURIComponent(remixTarget.title)}`
                  : '/pixel-studio.html',
                style: { width: '100%', height: '100%', border: 'none', backgroundColor: '#11131C' },
              })
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Asset Detail Modal */}
      <Modal visible={!!detailAsset} animationType="slide" transparent onRequestClose={() => setDetailAsset(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '90%' }]}>
            <ScrollView>
              {detailAsset && (
                <>
                  {detailAsset.category === '3D' ? (
                    <Asset3DViewer title={detailAsset.title} fileUrl={detailAsset.file_url} />
                  ) : null}
                  {detailAsset.image_url ? (
                    <Image
                      source={{ uri: detailAsset.image_url }}
                      style={styles.assetBannerImage}
                      resizeMode={detailAsset.image_url.startsWith('data:image/') ? 'contain' : 'cover'}
                    />
                  ) : null}
                  <Text style={styles.modalTitle}>{detailAsset.title}</Text>
                  <Text style={styles.assetDesc}>{detailAsset.description || 'No description provided.'}</Text>
                  <Text style={styles.authorText}>
                    [{detailAsset.category}] by @{detailAsset.author} • ★ {detailAsset.avg_rating || '-'} ({detailAsset.feedback_count || 0})
                  </Text>

                  {detailAsset.file_url ? (
                    <TouchableOpacity style={styles.openLinkBtn} onPress={() => handleOpenLink(detailAsset.file_url, detailAsset.id)}>
                      <Text style={styles.openLinkText}>[📥 DOWNLOAD_ASSET ({detailAsset.downloads ?? 0})]</Text>
                    </TouchableOpacity>
                  ) : null}

                  {detailAsset.category === '2D' && detailAsset.image_url && Platform.OS === 'web' ? (
                    <TouchableOpacity
                      style={[styles.openLinkBtn, { backgroundColor: '#FFD166', marginTop: 8 }]}
                      onPress={() => {
                        const target = { url: detailAsset.image_url, title: detailAsset.title };
                        setDetailAsset(null);
                        setRemixTarget(target);
                        setPixelModalVisible(true);
                      }}
                    >
                      <Text style={styles.openLinkText}>[🎨 도트 스튜디오에서 리믹스(포크)하기]</Text>
                    </TouchableOpacity>
                  ) : null}

                  <View style={styles.detailActionRow}>
                    <TouchableOpacity
                      style={[styles.detailActionBtn, detailAsset.is_liked && { backgroundColor: Theme.colors.primary }]}
                      onPress={handleLikeAsset}
                    >
                      <Text style={[styles.detailActionText, detailAsset.is_liked && { color: '#FFF' }]}>
                        ♥ {detailAsset.likes || 0}
                      </Text>
                    </TouchableOpacity>
                    {currentUsername && detailAsset.author === currentUsername && !editing && (
                      <TouchableOpacity style={styles.detailActionBtn} onPress={handleStartEdit}>
                        <Text style={styles.detailActionText}>[✏️ EDIT]</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {editing && (
                    <View style={{ marginTop: 14 }}>
                      <TextInput style={styles.modalInput} placeholder="Title" placeholderTextColor="#6B7280" value={editTitle} onChangeText={setEditTitle} />
                      <TextInput
                        style={[styles.modalInput, { height: 70 }]}
                        placeholder="Description"
                        placeholderTextColor="#6B7280"
                        multiline
                        value={editDesc}
                        onChangeText={setEditDesc}
                      />
                      <TextInput
                        style={styles.modalInput}
                        placeholder="Download / Repo Link URL"
                        placeholderTextColor="#6B7280"
                        value={editFileUrl}
                        onChangeText={setEditFileUrl}
                        autoCapitalize="none"
                      />
                      <TextInput
                        style={styles.modalInput}
                        placeholder="Thumbnail Image URL"
                        placeholderTextColor="#6B7280"
                        value={editImageUrl}
                        onChangeText={setEditImageUrl}
                        autoCapitalize="none"
                      />
                      {Platform.OS === 'web' && (
                        <TouchableOpacity style={styles.uploadFileBtn} onPress={() => pickImageInto(setEditImageUrl)} disabled={isUploading}>
                          <Text style={styles.uploadFileBtnText}>{isUploading ? '업로드 중...' : '📁 이미지 파일 업로드'}</Text>
                        </TouchableOpacity>
                      )}
                      <View style={styles.modalButtonRow}>
                        <TouchableOpacity style={styles.cancelModalButton} onPress={() => setEditing(false)}>
                          <Text style={styles.cancelModalText}>취소</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.submitModalButton} onPress={handleSaveEdit} disabled={isSavingEdit}>
                          <Text style={styles.submitModalText}>{isSavingEdit ? '저장 중...' : '저장'}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  <Text style={[styles.modalLabel, { marginTop: 18 }]}>리뷰 남기기</Text>
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <TouchableOpacity key={n} onPress={() => setRating(n)}>
                        <Text style={{ fontSize: 24 }}>{n <= rating ? '⭐' : '☆'}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={[styles.modalInput, { height: 70 }]}
                    placeholder="피드백을 남겨주세요..."
                    placeholderTextColor="#6B7280"
                    multiline
                    value={feedbackText}
                    onChangeText={setFeedbackText}
                  />
                  <TouchableOpacity style={styles.submitModalButton} onPress={handleSendFeedback} disabled={isSendingFeedback}>
                    <Text style={[styles.submitModalText, { textAlign: 'center' }]}>
                      {isSendingFeedback ? '등록 중...' : '[리뷰 등록]'}
                    </Text>
                  </TouchableOpacity>

                  <Text style={[styles.modalLabel, { marginTop: 20 }]}>💬 리뷰 ({detailAsset.feedbacks?.length || 0})</Text>
                  {detailLoading ? <ActivityIndicator color={Theme.colors.primary} /> : null}
                  {(detailAsset.feedbacks || []).map((f: any) => (
                    <View key={f.id} style={{ marginBottom: 12 }}>
                      <Text style={{ fontWeight: '700', color: Theme.colors.text }}>
                        @{f.author} {'⭐'.repeat(f.rating || 0)}
                      </Text>
                      <Text style={{ color: Theme.colors.text, marginTop: 2 }}>{f.content}</Text>
                    </View>
                  ))}
                </>
              )}
            </ScrollView>
            <TouchableOpacity style={[styles.cancelModalButton, { alignSelf: 'flex-end' }]} onPress={() => setDetailAsset(null)}>
              <Text style={styles.cancelModalText}>[닫기]</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Upload Asset Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>// SHARE_GAME_ASSET</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="에셋 제목 (예: 16x16 슬라임 도트 스프라이트)"
              placeholderTextColor="#6B7280"
              value={newTitle}
              onChangeText={setNewTitle}
            />

            <TextInput
              style={styles.modalInput}
              placeholder="썸네일/스프라이트 URL 또는 도트 공방에서 전송"
              placeholderTextColor="#6B7280"
              value={newImageUrl}
              onChangeText={setNewImageUrl}
              autoCapitalize="none"
            />
            {Platform.OS === 'web' && (
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                <TouchableOpacity style={[styles.uploadFileBtn, { flex: 1, marginBottom: 0 }]} onPress={() => pickImageInto(setNewImageUrl)} disabled={isUploading}>
                  <Text style={styles.uploadFileBtnText}>{isUploading ? '업로드 중...' : '📁 PC 파일 업로드'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.uploadFileBtn, { flex: 1, marginBottom: 0, backgroundColor: '#FFD166' }]}
                  onPress={() => {
                    setModalVisible(false);
                    setPixelModalVisible(true);
                  }}
                >
                  <Text style={[styles.uploadFileBtnText, { color: '#11131C', fontWeight: '900' }]}>🎨 웹 도트 직접 찍기</Text>
                </TouchableOpacity>
              </View>
            )}

            {Platform.OS === 'web' && (
              <View style={{ marginBottom: 10, gap: 6 }}>
                <TouchableOpacity
                  disabled={isUploadingAssetFile}
                  onPress={async () => {
                    setAssetUploadError(null);
                    setIsUploadingAssetFile(true);
                    try {
                      const uploaded = await ApiClient.pickAndUploadAssetFile();
                      if (uploaded?.url) {
                        setNewFileUrl(uploaded.url);
                        const lower = (uploaded.filename || uploaded.url).toLowerCase();
                        if (/\.(glb|obj)$/.test(lower)) setNewCategory('3D');
                        else if (/\.(wav|ogg|mp3)$/.test(lower)) setNewCategory('Audio');
                        else if (/\.(cs|gd)$/.test(lower)) setNewCategory('Code');
                        else if (/\.(png|jpe?g|webp)$/.test(lower)) {
                          setNewCategory('2D');
                          if (!newImageUrl.trim()) setNewImageUrl(uploaded.url);
                        }
                      }
                    } catch (err: any) {
                      setAssetUploadError(err?.message || '실파일 업로드 실패');
                    } finally {
                      setIsUploadingAssetFile(false);
                    }
                  }}
                  style={{
                    backgroundColor: 'rgba(0, 229, 255, 0.14)',
                    borderWidth: 1,
                    borderColor: '#00E5FF',
                    borderRadius: 8,
                    paddingVertical: 9,
                    paddingHorizontal: 12,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                    {isUploadingAssetFile
                      ? '⏳ 서버에 에셋 실파일 업로드 중...'
                      : '📦 실파일 직접 업로드 (.GLB/.OBJ/.WAV/.CS/.GD/.PNG/.ZIP · 최대 10MB)'}
                  </Text>
                </TouchableOpacity>
                {assetUploadError ? (
                  <Text style={{ fontSize: 11, color: '#F43F5E', fontWeight: '700' }}>⚠️ {assetUploadError}</Text>
                ) : null}
              </View>
            )}

            <TextInput
              style={styles.modalInput}
              placeholder="다운로드 링크 / GitHub 주소 / 업로드 URL (선택)"
              placeholderTextColor="#6B7280"
              value={newFileUrl}
              onChangeText={setNewFileUrl}
              autoCapitalize="none"
            />

            <TextInput
              style={[styles.modalInput, { height: 70 }]}
              placeholder="에셋 설명 및 라이선스 안내 (예: 상업적 무료 사용 가능)..."
              placeholderTextColor="#6B7280"
              multiline
              value={newDescription}
              onChangeText={setNewDescription}
            />

            {newCategory === 'Code' && (
              <TextInput
                style={[styles.modalInput, { height: 85, fontFamily: 'monospace', fontSize: 12 }]}
                placeholder="핵심 C# / GDScript / Shader 코드 스니펫 붙여넣기 (선택)"
                placeholderTextColor="#6B7280"
                multiline
                value={newCodeSnippet}
                onChangeText={setNewCodeSnippet}
              />
            )}

            <Text style={styles.modalLabel}>Category:</Text>
            <View style={styles.categorySelectRow}>
              {(['2D', '3D', 'Audio', 'UI', 'Code'] as const).map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.catSelectBadge, newCategory === cat && styles.activeCatSelectBadge]}
                  onPress={() => setNewCategory(cat)}
                >
                  <Text style={[styles.catSelectText, newCategory === cat && styles.activeCatSelectText]}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.modalLabel, { marginTop: 4 }]}>License (상업적 이용 허용 범위):</Text>
            <View style={styles.categorySelectRow}>
              {(['CC0', 'CC-BY', 'MIT'] as const).map((lic) => (
                <TouchableOpacity
                  key={lic}
                  style={[
                    styles.catSelectBadge,
                    newLicense === lic && { backgroundColor: '#22C55E', borderColor: '#22C55E' },
                  ]}
                  onPress={() => setNewLicense(lic)}
                >
                  <Text style={[styles.catSelectText, newLicense === lic && { color: '#0B0F16', fontWeight: '900' }]}>{lic}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalButtonRow}>
              <TouchableOpacity style={styles.cancelModalButton} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelModalText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitModalButton} onPress={handleCreateAsset} disabled={isSubmitting}>
                <Text style={styles.submitModalText}>{isSubmitting ? 'Posting...' : '[SHARE_ASSET]'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 0, backgroundColor: Theme.colors.background },
  headerSection: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 12, flexWrap: 'wrap', gap: 8,
    backgroundColor: Theme.colors.surface,
    borderWidth: 1, borderColor: Theme.colors.border,
    borderRadius: 12, padding: 14,
  },
  headerTitle: { fontSize: 16, fontWeight: '900', color: Theme.colors.primary, fontFamily: 'monospace' },
  uploadButton: { backgroundColor: Theme.colors.primary, borderWidth: 1, borderColor: Theme.colors.primary, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  uploadButtonText: { color: '#FFF', fontWeight: '900', fontSize: 11.5, fontFamily: 'monospace' },
  searchContainer: { marginBottom: 10 },
  searchBox: { width: '100%' },
  searchInput: { paddingHorizontal: 14, paddingVertical: 10, fontSize: 13, color: Theme.colors.text, fontFamily: 'monospace' },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', marginVertical: 4, gap: 6 },
  pill: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: Theme.colors.border, backgroundColor: Theme.colors.pillBg },
  activePill: { backgroundColor: Theme.colors.primary, borderColor: Theme.colors.primary },
  pillText: { fontSize: 11.5, color: Theme.colors.textLight, fontWeight: '800', fontFamily: 'monospace' },
  activePillText: { color: '#FFF', fontWeight: '900' },
  listContent: { paddingBottom: 110 },
  cardWrapper: { marginBottom: 14 },
  card: { padding: 12, width: '100%', flex: 1, overflow: 'hidden' },
  squareStage: { width: '100%', aspectRatio: 1, maxHeight: 225, borderRadius: 4, overflow: 'hidden', borderWidth: 1, borderColor: Theme.colors.border },
  assetBannerImage: { width: '100%', height: 180, borderRadius: 4, marginBottom: 10, backgroundColor: Theme.colors.insetBg },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 },
  categoryBadge: { backgroundColor: Theme.colors.pillBg, borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: 4 },
  categoryBadgeText: { fontSize: 10.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' },
  ratingText: { fontSize: 11.5, fontWeight: '800', color: '#FFD166', fontFamily: 'monospace' },
  bookmarkPill: { backgroundColor: Theme.colors.pillBg, borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: 4 },
  bookmarkPillText: { fontSize: 10, fontWeight: '900', color: Theme.colors.textLight, fontFamily: 'monospace' },
  assetTitle: { fontSize: 14.5, fontWeight: '800', color: Theme.colors.text, marginBottom: 4, lineHeight: 20 },
  assetDesc: { fontSize: 12, color: Theme.colors.textLight, marginBottom: 8, lineHeight: 17 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1.5, borderTopColor: Theme.colors.border, paddingTop: 8 },
  authorText: { fontSize: 11.5, color: Theme.colors.textLight, fontWeight: '800', fontFamily: 'monospace' },
  likesText: { fontSize: 12, fontWeight: '900', color: Theme.colors.text, fontFamily: 'monospace' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 40 },
  emptyText: { fontSize: 14, color: Theme.colors.textLight, fontWeight: '800', fontFamily: 'monospace' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 18 },
  modalContent: { backgroundColor: Theme.colors.surface, borderWidth: 2, borderColor: Theme.colors.border, borderRadius: 6, padding: 18 },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#FFD166', fontFamily: 'monospace', marginBottom: 14 },
  modalInput: { backgroundColor: Theme.colors.background, borderWidth: 1.5, borderColor: Theme.colors.border, borderRadius: 4, padding: 10, marginBottom: 10, fontSize: 13.5, color: Theme.colors.text },
  modalLabel: { fontSize: 12.5, fontWeight: '800', color: Theme.colors.textLight, marginBottom: 8, fontFamily: 'monospace' },
  categorySelectRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 },
  catSelectBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4, borderWidth: 1.5, borderColor: Theme.colors.border, backgroundColor: Theme.colors.pillBg },
  activeCatSelectBadge: { backgroundColor: Theme.colors.primary, borderColor: Theme.colors.primary },
  catSelectText: { fontSize: 12, color: Theme.colors.textLight, fontWeight: '800', fontFamily: 'monospace' },
  activeCatSelectText: { color: '#FFF', fontWeight: '900' },
  modalButtonRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  cancelModalButton: { paddingHorizontal: 14, paddingVertical: 9 },
  cancelModalText: { color: Theme.colors.textLight, fontWeight: '800', fontFamily: 'monospace' },
  submitModalButton: { backgroundColor: Theme.colors.primary, paddingHorizontal: 18, paddingVertical: 9, borderRadius: 4 },
  submitModalText: { color: '#FFF', fontWeight: '900', fontFamily: 'monospace' },
  openLinkBtn: { backgroundColor: '#00E5FF', paddingVertical: 11, borderRadius: 4, alignItems: 'center', marginTop: 10 },
  openLinkText: { color: '#11131C', fontWeight: '900', fontSize: 13, fontFamily: 'monospace' },
  uploadFileBtn: { backgroundColor: Theme.colors.pillBg, borderWidth: 1.5, borderColor: Theme.colors.border, paddingVertical: 9, borderRadius: 4, alignItems: 'center', marginBottom: 10 },
  uploadFileBtnText: { color: Theme.colors.text, fontWeight: '800', fontSize: 12 },
  detailActionRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  detailActionBtn: { backgroundColor: Theme.colors.pillBg, borderWidth: 1.5, borderColor: Theme.colors.border, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 4 },
  detailActionText: { fontWeight: '900', fontSize: 12, color: Theme.colors.text, fontFamily: 'monospace' },
});
