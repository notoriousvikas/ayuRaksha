import express from 'express';
import * as controller from './user.controller.js';
import { verifyAuth, authRateLimiter } from '../../middleware/authentication.middleware.js';

const router = express.Router();

router.post('/register', authRateLimiter, controller.register);
router.post('/login', authRateLimiter, controller.login);
router.post('/refresh-token', authRateLimiter, controller.refreshToken);

router.use(verifyAuth);
router.post('/logout', controller.logout);
router.post('/logout-all', controller.logoutAll);
router.get('/me', controller.getMe);
router.post('/change-password', controller.changePassword);
router.route('/').get(controller.listUsers);
router
  .route('/:id')
  .get(controller.getUser)
  .patch(controller.updateUser)
  .delete(controller.deleteUser);

export default router;
