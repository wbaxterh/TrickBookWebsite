import { PlaylistAdd } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Snackbar,
  Typography,
} from '@mui/material';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../../../auth/AuthContext';
import PageHeader from '../../../components/PageHeader';
import TrickProgressionSection from '../../../components/TrickProgressionSection';
import VerifiedPerformances from '../../../components/VerifiedPerformances';
import { getSortedTricksData, getTrickNetwork } from '../../../lib/apiTrickipedia';
import { addTrickFromTrickipedia, getUserTrickLists } from '../../../lib/apiTrickLists';
import styles from '../../../styles/trickipedia.module.css';

// Map URL slugs to exact DB category names
const CATEGORY_MAP = {
  skateboarding: 'Skateboarding',
  snowboarding: 'Snowboarding',
  surfing: 'Surfing',
  bmx: 'BMX',
  scooter: 'Scooter',
  'inline-skating': 'Inline Skating',
  longboarding: 'Longboarding',
};

function getCategoryName(slug) {
  if (!slug) return '';
  return (
    CATEGORY_MAP[slug.toLowerCase().replace(/\s+/g, '-')] ||
    slug.charAt(0).toUpperCase() + slug.slice(1)
  );
}

export default function TrickDetailPage() {
  const router = useRouter();
  const { category, trick } = router.query;
  const { loggedIn, token, userId } = useContext(AuthContext);

  const [trickData, setTrickData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [network, setNetwork] = useState(null);

  // Add to TrickList modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [userLists, setUserLists] = useState([]);
  const [loadingLists, setLoadingLists] = useState(false);
  const [adding, setAdding] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    if (!category || !trick) return;
    const fetchTrick = async () => {
      const categoryName = getCategoryName(category);
      const tricks = await getSortedTricksData(categoryName);
      const found = tricks.find((t) => t.url === trick || t.id === trick);
      setTrickData(found || null);
      setNetwork(found ? await getTrickNetwork(found.id) : null);
      setLoading(false);
    };
    fetchTrick();
  }, [category, trick]);

  // Fetch user's trick lists when modal opens
  const handleOpenAddModal = async () => {
    if (!loggedIn) {
      router.push('/login');
      return;
    }
    setAddModalOpen(true);
    setLoadingLists(true);
    try {
      const lists = await getUserTrickLists(userId, token);
      setUserLists(lists || []);
    } catch (_error) {
      setSnackbar({ open: true, message: 'Failed to load your trick lists', severity: 'error' });
    } finally {
      setLoadingLists(false);
    }
  };

  // Add trick to selected list
  const handleAddToList = async (listId) => {
    setAdding(true);
    try {
      await addTrickFromTrickipedia(listId, trickData, token);
      setSnackbar({
        open: true,
        message: `Added "${trickData.name}" to your list!`,
        severity: 'success',
      });
      setAddModalOpen(false);
    } catch (_error) {
      setSnackbar({ open: true, message: 'Failed to add trick to list', severity: 'error' });
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return <Typography variant="h5">Loading...</Typography>;
  }

  if (!trickData) {
    return (
      <Container className="py-5">
        <Typography variant="h2" color="error" align="center">
          404
        </Typography>
        <Typography variant="h5" align="center">
          This trick could not be found.
        </Typography>
      </Container>
    );
  }

  const featuredTutorial = network?.featuredTutorial;
  const youtubeId = featuredTutorial?.canonicalUrl?.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([^&?/]+)/,
  )?.[1];

  return (
    <>
      <Head>
        <title>{trickData.name} - The Trick Book</title>
        <meta name="description" content={trickData.description} />
      </Head>
      <Container maxWidth="lg" sx={{ px: { xs: 2, md: 4 }, py: 4 }}>
        <div className={styles.trickipediaContainer} style={{ padding: 0 }}>
          <PageHeader title={trickData.name} heroImage={trickData.images?.[0]} />
          <Box
            className="my-4"
            display="flex"
            gap={2}
            alignItems="center"
            justifyContent="space-between"
            flexWrap="wrap"
          >
            <Box display="flex" gap={2}>
              <Chip label={trickData.category} color="primary" className="me-2" />
              <Chip label={trickData.difficulty} color="secondary" />
            </Box>
            <Button
              variant="contained"
              startIcon={<PlaylistAdd />}
              onClick={handleOpenAddModal}
              sx={{
                backgroundColor: '#FFD700 !important',
                color: '#000 !important',
                '&:hover': { backgroundColor: '#FFC700 !important' },
                fontWeight: 700,
                letterSpacing: '0.5px',
              }}
            >
              Add to TrickList
            </Button>
          </Box>
          <Box className={styles.detailLayout}>
            <Box className={styles.lessonColumn}>
              <Typography variant="h5" className="mb-3">
                {trickData.description}
              </Typography>
              <VerifiedPerformances kind="trick" id={trickData.id} />
              {featuredTutorial && (
                <Box component="section" className={styles.featuredTutorial}>
                  <Typography variant="overline">Featured lesson</Typography>
                  <Typography variant="h5" component="h2">
                    {featuredTutorial.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {featuredTutorial.instructor?.name || featuredTutorial.publisher?.name}
                    {featuredTutorial.instructor?.credential
                      ? ` · ${featuredTutorial.instructor.credential}`
                      : ''}
                  </Typography>
                  {youtubeId ? (
                    <Box className={styles.videoFrame}>
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
                        title={featuredTutorial.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </Box>
                  ) : (
                    <Button
                      component="a"
                      href={featuredTutorial.canonicalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Watch on source
                    </Button>
                  )}
                  <a
                    href={featuredTutorial.canonicalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.sourceLink}
                  >
                    {featuredTutorial.attributionText || 'View and credit the original source'}
                  </a>
                </Box>
              )}
              {trickData.images && trickData.images.length > 0 && (
                <img
                  src={trickData.images[0]}
                  alt={trickData.name}
                  style={{
                    display: 'block',
                    maxWidth: 400,
                    width: '100%',
                    borderRadius: 8,
                    margin: '24px auto',
                  }}
                />
              )}
              <Box className="mb-4">
                <Typography variant="h6">Steps:</Typography>
                <ol>
                  {trickData.steps?.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </Box>
              {trickData.tips?.length > 0 && (
                <Box component="section" className="mb-4">
                  <Typography variant="h6">Practical tips</Typography>
                  <ul>
                    {trickData.tips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </Box>
              )}
              {trickData.commonMistakes?.length > 0 && (
                <Box component="section" className="mb-4">
                  <Typography variant="h6">Common mistakes and fixes</Typography>
                  <List>
                    {trickData.commonMistakes.map((mistake) => (
                      <ListItem key={`${mistake.mistake}-${mistake.fix}`}>
                        <ListItemText
                          className={styles.mistakeText}
                          primary={mistake.mistake}
                          secondary={mistake.fix}
                        />
                      </ListItem>
                    ))}
                  </List>
                </Box>
              )}
              {trickData.safety?.length > 0 && (
                <Alert severity="warning" className="mb-4">
                  {trickData.safety.join(' ')}
                </Alert>
              )}
              {trickData.videos && trickData.videos.length > 0 ? (
                <Box className="mb-4">
                  <Typography variant="h6" className="mb-2">
                    Tutorials & Videos
                  </Typography>
                  {trickData.videos.map((video, idx) => (
                    <Box
                      key={idx}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        py: 1,
                        px: 2,
                        mb: 1,
                        borderRadius: 1,
                      }}
                      className={styles.videoRow}
                    >
                      <a
                        href={video.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.videoLink}
                      >
                        {video.title || video.url}
                      </a>
                      <Chip
                        label={video.platform || 'link'}
                        size="small"
                        sx={{
                          ml: 2,
                          textTransform: 'capitalize',
                          backgroundColor:
                            video.platform === 'youtube'
                              ? '#c00000'
                              : video.platform === 'instagram'
                                ? '#ad1f57'
                                : video.platform === 'tiktok'
                                  ? '#000'
                                  : '#555',
                          color: '#fff',
                          fontSize: '0.7rem',
                        }}
                      />
                    </Box>
                  ))}
                </Box>
              ) : trickData.videoUrl ? (
                <Box className="mb-4">
                  <Typography variant="h6">Video Tutorial:</Typography>
                  <a
                    href={trickData.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.videoLink}
                  >
                    {trickData.videoUrl}
                  </a>
                </Box>
              ) : null}
              {trickData.source && (
                <Typography variant="body2" className={styles.sourceAttribution}>
                  Source: {trickData.source}
                </Typography>
              )}
            </Box>
            <Box component="aside" className={styles.pathRail} aria-label="Your progression path">
              <TrickProgressionSection
                title="Learn these first"
                kind="foundations"
                edges={network?.foundations}
              />
              <TrickProgressionSection title="Try next" kind="next" edges={network?.nextSteps} />
              <TrickProgressionSection
                title="Related variations"
                kind="related"
                edges={network?.related}
              />
            </Box>
          </Box>
        </div>
      </Container>

      {/* Add to TrickList Modal */}
      <Dialog open={addModalOpen} onClose={() => setAddModalOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add to TrickList</DialogTitle>
        <DialogContent>
          {loadingLists ? (
            <Box display="flex" justifyContent="center" py={4}>
              <CircularProgress sx={{ color: '#FFD700' }} />
            </Box>
          ) : userLists.length > 0 ? (
            <List>
              {userLists.map((list) => (
                <ListItem key={list._id} disablePadding>
                  <ListItemButton onClick={() => handleAddToList(list._id)} disabled={adding}>
                    <ListItemText
                      primary={list.name}
                      secondary={`${list.tricks?.length || 0} tricks`}
                    />
                    {adding && <CircularProgress size={20} sx={{ color: '#FFD700' }} />}
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          ) : (
            <Box textAlign="center" py={4}>
              <Typography variant="body1" color="textSecondary" gutterBottom>
                You don&apos;t have any trick lists yet.
              </Typography>
              <Button variant="outlined" onClick={() => router.push('/trickbook')} sx={{ mt: 2 }}>
                Go to My TrickLists
              </Button>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddModalOpen(false)}>Cancel</Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar for feedback */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
}
