import jwt from 'jsonwebtoken'

export interface JWTPlayload {
  userId: number;
  email: string;
  type?:string;
}

export class TokenManager {
  private static readonly JWT_SECRET = process.env.JWT_SECRET!;
  private static readonly ACCESS_TOKEN_EXPIRES= '1H';
  private static readonly REFRESH_TOKEN_EXPIRES = '7D';
  private static readonly RESET_TOKEN_EXPIRES = '1H';

  // Gerar o token de acesso 
  static generateAccessToken(playload: Omit<JWTPlayload, 'type'>): string {
    return jwt.sign(
      {...playload, type: 'access'},
      this.JWT_SECRET,
      { expiresIn: this.ACCESS_TOKEN_EXPIRES}
    );
  }

  // Gerar Token refresh
  static generateRefreshToken(playload: Omit<JWTPlayload, 'type'> ): string {
    return jwt.sign(
      { ...playload, type: 'refresh' },
      this.JWT_SECRET,
      { expiresIn: this.REFRESH_TOKEN_EXPIRES }
    );
  }

    // Gerar Token para reset de senha 
  static generateResetToken(userId: number, email: string): string {
    return jwt.sign(
      { userId, email, type: 'password_reset' },
      this.JWT_SECRET,
      { expiresIn: this.RESET_TOKEN_EXPIRES }
    );
  };

  // verificar token generico 
  static verifyToken(token: string) : JWTPlayload {
    try {
      return jwt.verify(token, this.JWT_SECRET) as JWTPlayload;
    }catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Token expirado');
      }
      if( error instanceof jwt.JsonWebTokenError) {
        throw new Error('Token invalido');
      }
      throw new Error(' Erro ao verificar o token ');
    }
  }

  // Verificar token especifico por tipo
  static verifyTokenType(token: string, expectedType: string): JWTPlayload {
    const playload = this.verifyToken(token);

    if(playload.type !== expectedType) {
      throw new Error(`Tipo de token invalido. Esperando: ${expectedType}`);
    }
    return playload;
  }

  //Decodificar token sem verificar (espesifico para debug )
  static decodeToken(token: string): JWTPlayload | null {
    return jwt.decode(token) as JWTPlayload | null;
  }

  // verificar se o token de acesso está prestes a expirar ( para refresh )

  static isTokenExpiringSoon(token: string, thresholdMinutes: number = 15): boolean {
    try {
      const playload = this.decodeToken(token);
      if(!playload || !(playload as any).exp) return true;

      const exp = (playload as any).exp * 10000;
      const now = Date.now();
      const threshold = thresholdMinutes * 60 * 10000;

      return (exp - now ) <= threshold;
    }catch {
      return true;
    };
  };
};


export const generateToken = (payload: Omit<JWTPlayload, 'type'>): string => {
  return TokenManager.generateAccessToken(payload);
};

export const verifyToken = (token: string): JWTPlayload => {
  return TokenManager.verifyToken(token);
};

