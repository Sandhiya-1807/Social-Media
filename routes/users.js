const express = require('express');
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function getUserStats(userId, currentUserId) {
  return {
    postCount: db.countPosts(userId),
    followerCount: db.countFollowers(userId),
    followingCount: db.countFollowing(userId),
    isFollowing: currentUserId && currentUserId !== userId
      ? db.isFollowing(currentUserId, userId)
      : false
  };
}

router.get('/discover/suggested', requireAuth, (req, res) => {
  const suggested = db.getSuggestedUsers(req.session.userId, 10);
  res.json({ users: suggested });
});

router.get('/discover/search', requireAuth, (req, res) => {
  const q = req.query.q || '';
  const results = db.searchUsers(q, req.session.userId);
  res.json({ users: results });
});

router.get('/:id', requireAuth, (req, res) => {
  const user = db.findUserById(req.params.id);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const stats = getUserStats(user.id, req.session.userId);
  res.json({ user: { ...db.publicUser(user), ...stats } });
});

router.put('/profile', requireAuth, (req, res) => {
  const { bio, avatar } = req.body;

  const user = db.updateUser(req.session.userId, {
    bio: bio ?? '',
    avatar: avatar ?? ''
  });

  const stats = getUserStats(user.id, req.session.userId);
  res.json({ user: { ...db.publicUser(user), ...stats } });
});

router.post('/:id/follow', requireAuth, (req, res) => {
  const followingId = parseInt(req.params.id, 10);

  if (followingId === req.session.userId) {
    return res.status(400).json({ error: 'You cannot follow yourself' });
  }

  if (!db.findUserById(followingId)) {
    return res.status(404).json({ error: 'User not found' });
  }

  const result = db.toggleFollow(req.session.userId, followingId);
  res.json({ ...result, message: result.following ? 'Followed' : 'Unfollowed' });
});

router.get('/:id/followers', requireAuth, (req, res) => {
  res.json({ followers: db.getFollowers(req.params.id) });
});

router.get('/:id/following', requireAuth, (req, res) => {
  res.json({ following: db.getFollowing(req.params.id) });
});

module.exports = router;
