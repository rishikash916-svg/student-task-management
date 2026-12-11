const express = require('express');
const Task = require('../models/Task');

const router = express.Router();

function requireLogin(req, res, next) {
  if (!req.session.userId) return res.redirect('/login');
  next();
}

function taskFields(body) {
  const { title, description, category, dueDate, priority, status } = body;
  return { title, description, category, dueDate: dueDate || null, priority, status };
}

router.get('/dashboard', requireLogin, async (req, res) => {
  const uid = req.session.userId;
  const count = s => Task.countDocuments({ user: uid, status: s });
  const [pending, inProgress, completed] = await Promise.all([
    count('Pending'), count('In Progress'), count('Completed')
  ]);
  const upcoming = await Task.find({
    user: uid,
    status: { $ne: 'Completed' },
    dueDate: { $gte: new Date() }
  }).sort({ dueDate: 1 }).limit(5);
  res.render('dashboard', { pending, inProgress, completed, upcoming, name: req.session.userName });
});

router.get('/tasks', requireLogin, async (req, res) => {
  const q = { user: req.session.userId };
  const { search, status, category, priority } = req.query;
  if (search) q.title = { $regex: search, $options: 'i' };
  if (status) q.status = status;
  if (category) q.category = { $regex: category, $options: 'i' };
  if (priority) q.priority = priority;
  const tasks = await Task.find(q).sort({ dueDate: 1 });
  res.render('tasks', { tasks, query: req.query });
});

router.get('/tasks/new', requireLogin, (req, res) =>
  res.render('task-form', { task: null, action: '/tasks' }));

router.post('/tasks', requireLogin, async (req, res) => {
  await Task.create({ ...taskFields(req.body), user: req.session.userId });
  res.redirect('/tasks');
});

router.get('/tasks/:id/edit', requireLogin, async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, user: req.session.userId });
  if (!task) return res.redirect('/tasks');
  res.render('task-form', { task, action: `/tasks/${task._id}/edit` });
});

router.post('/tasks/:id/edit', requireLogin, async (req, res) => {
  await Task.updateOne({ _id: req.params.id, user: req.session.userId }, taskFields(req.body));
  res.redirect('/tasks');
});

router.post('/tasks/:id/status', requireLogin, async (req, res) => {
  await Task.updateOne({ _id: req.params.id, user: req.session.userId }, { status: req.body.status });
  res.redirect('/tasks');
});

router.post('/tasks/:id/delete', requireLogin, async (req, res) => {
  await Task.deleteOne({ _id: req.params.id, user: req.session.userId });
  res.redirect('/tasks');
});

module.exports = router;