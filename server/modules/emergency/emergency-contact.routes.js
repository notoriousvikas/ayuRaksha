import express from 'express';
import * as controller from './emergency-contact.controller.js';
import { verifyAuth } from '../../middleware/authentication.middleware.js';

const router = express.Router();

router.use(verifyAuth);

router.get('/', controller.listContacts);
router.post('/', controller.createContact);
router.patch('/:id', controller.updateContact);
router.delete('/:id', controller.deleteContact);

export default router;
