import { Router, Request, Response } from 'express';
import { uploadMiddleware, validateMagicBytes } from '../middlewares/upload.middleware.js';
import { authMiddleware, adminMiddleware } from '../middlewares/auth.middleware.js';

const router = Router();

/**
 * @route POST /api/upload/image
 * @desc Faz upload de uma imagem
 * @access Private (Admin)
 */
router.post(
    '/image',
    authMiddleware,
    adminMiddleware,
    uploadMiddleware.single('file'),
    validateMagicBytes,
    (req: Request, res: Response): void => {
        try {
            if (!req.file) {
                res.status(400).json({ error: 'Nenhum arquivo enviado ou tipo de arquivo inválido.' });
                return;
            }

            // URL absoluta: a imagem é servida pelo backend (/uploads), mas
            // exibida no site (outra origem) e validada como URL no cadastro
            // de produto — um caminho relativo quebrava os dois.
            const base = (process.env.BACKEND_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
            const url = `${base}/uploads/${req.file.filename}`;

            res.status(200).json({
                message: 'Upload concluído com sucesso',
                url,
            });
        } catch (error) {
            console.error('Erro no upload de imagem:', error);
            res.status(500).json({ error: 'Erro interno ao processar upload.' });
        }
    }
);

export default router;
