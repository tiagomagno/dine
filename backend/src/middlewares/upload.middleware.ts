import multer from 'multer';
import path from 'path';
import fs from 'fs';
// @ts-ignore
import { fileTypeFromFile } from 'file-type';
import { Request, Response, NextFunction } from 'express';

// Garantir que a pasta uploads existe
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Configuração do Multer para armazenamento local
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
        // Gerar nome único para o arquivo
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, file.fieldname + '-' + uniqueSuffix + ext);
    }
});

// Filtro para aceitar apenas imagens
const fileFilter = (_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else {
        cb(new Error('Apenas imagens são permitidas!'));
    }
};

export const uploadMiddleware = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // Limite de 5MB
    }
});

export const validateMagicBytes = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.file) {
        next();
        return;
    }
    
    try {
        const type = await fileTypeFromFile(req.file.path);
        
        if (!type || !type.mime.startsWith('image/')) {
            fs.unlinkSync(req.file.path);
            res.status(400).json({ error: 'Arquivo inválido (Assinatura / Magic Byte rejeitado)' });
            return;
        }
        
        next();
    } catch (error) {
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        console.error('Erro ao processar Magic Bytes:', error);
        res.status(500).json({ error: 'Erro interno ao verificar o arquivo' });
    }
};
