// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * jauges.js - les petites jauges (essence, huile) et les chiffres aux couleurs de la bande (0.26.0).
 * Deux options, coupees au depart. Compteur 330 / 8 seulement : c'est le seul mesure en voiture,
 * sur trois photos qui se recoupent a un tiers de pixel.
 *
 * Jauges : une lueur le long de la ligne blanche. La reserve rouge, le froid bleu et le chaud
 * rouge ne sont pas recouverts : ce sont des informations. Les aiguilles restent visibles.
 *
 * Chiffres : BMW ne laisse pas teinter les siens. Une couche de couleur a leur forme exacte se
 * pose dessus, avec une lueur autour : un ecart d'un pixel ne montre pas de bord blanc.
 * La vitesse en grand, l'heure et les temperatures ne changent jamais.
 */
const zlib = require('zlib');
const bande = require('./bande');
const couleurs = require('./couleurs');

const POUR = 'm330';
/* Le milieu de la ligne blanche, du bas vers le haut, entre les zones rouges et bleues. */
const LIGNES = [
    { rect: { x: 4, y: 438, w: 136, h: 214 }, centre: [110, 550], pts: [[124, 640], [98, 626], [76, 610], [60, 589], [48, 569], [37, 549], [26, 529], [19, 509], [18, 490], [25, 470], [38, 451]] },
    { rect: { x: 1786, y: 464, w: 130, h: 188 }, centre: [1810, 550], pts: [[1801, 637], [1826.5, 624], [1846.5, 605], [1859, 590], [1871.5, 572], [1885, 545], [1895, 522.5], [1901.5, 506], [1904.5, 490], [1903.5, 477]] }
];
const DEHORS = 7, PLEIN = 8, HALO = 10;               // largeur de la lueur, de chaque cote de la ligne
/* [texte, x, y, largeur, hauteur, forme] : 4 bits par point, compresses. Les 21 premiers sont
 * les nombres des deux arcs ; les six autres, ceux des petites jauges (place : PETITS). */
const FORMES = [
    ['0', 423, 563, 34, 37, 'eNpjYKAZUHF1UVISgHMt7/8HgX/HoULs/2HgIkQgHy7wHSJwHi7wG8xnhPP//wULMCME/gvABP4FMPnABViBjB8MDExwATYg4wuQvg8TADnjI9Qy3AIPgPR+IG2AV+A8TIADXQUnugAXkPEJ6KX3MAEeIOMXA4PWf2SB/7f3/kcVgAK4GSjeZ0Pw/6AH4ReIgOR7WAg6QOOFKRLMXW6AiDnREGNjAdolDAYAserknw=='],
    ['30', 311, 563, 57, 36, 'eNpjYBhsgKVyZnt5eYghmCPsGhpqbASXs/0PAf8WMTBInAcz/y4TgMjJ/YeBiwy6MOZfiCQrXO5/ATec+QOiMR8u8JcJoe4CWA5J4FM9gq0Acem526tmzL4PErAAETtm7QeSX5E9owcU+LweSBxgYIgHUgFIcozvgQKSQPwdYs83uER45yyQ3IV+IOHAwMAHcjZUjvk9xAW/uEBOAgoAQ+EnTON8qPMmgBhAPg+IDZWDefs3B5B4ANH4C6axHyr5AKjxL1TxBpiNME9bQ0MF6J3f8MhasyId5L3f/zE1gsF6mMkQG/8iy8FjSQASe5AgZ5l9BgjOw+R+GQr6/Id4ByiHiIJf9xHsjyhWAUEmgvkPLMeDFI/xCPYBFN8DDWV8D2d/h8QF3JpfAmxwuT/QiKqGKP83mYGBDabzhwDMf+6z9qxsDwIrNMlYtfrM6emBDIMPAAD5EKqJ'],
    ['60', 245, 495, 57, 36, 'eNpjYBh0QCW8c/bulWVBILZweOfM9lBnBagU8/n/EPDHgIF1P5R9UwAi9x8ODDjhzD8QjfPhAr/ZEeq+guX4EAIb3iPYDWiGLuRBsH+CNcaDzF+1atXKdgOG9UD2i/QekOQEkBwbkPEL6mouIPszAwMvXKM/TBUQAH3xF0j1A4UWgPgsICNWzmwvTw1i4AY5CSL0G6zYHu6CXwLnIabZQ9QwMDAhnPeLF+J+JrhGfYTkDxAGCslj0Qj3OFwjP6rcD6hZYI0gVf/aMuYiaWRG0TgB4mmYRn9kjcDAYbwPC3ZIeCE0/p65Bx4ThYKq73E5FRan6H78hyQJ1siIJJCL6h0GcDBDwYF6hBmQRGcHF9jEeB4uFwCJPM2zEO4yAQbGLKjsdgV4SjbraEtzgjBFKjo6V5YIDL7cxgAA3zLKmg=='],
    ['90', 191, 409, 57, 36, 'eNpjYBh8gEk51FhJAMJWMjZWUkJIRb3/DwK3EhkYGOeCmf/vNEGkGPf/h4LvDMzvYewfEEm43P/PDOfh7G9gOX04/39DPIK9ACTHguD/5kRigzX6g5hvwVYdWA8SXXUOxN4A0/jPgEEbJMwFsYobRSNQVT6IAmr8xwBlg+TYgIw/DAycMI1AQWa4RpCqPxVrQbZcAGr8CXU9XCMU/AVpnAAMElSnQgBI43egkDxMIyOaxgZkjVxIGudDbIRrZGCbfffsXbDcPw50G6GR0g8UeNCP0HgAOZ5hGjdANP6F6gFGubEbKJYu9IMDkXE+iA2Ws0E4FaTx/8k17yHhBQQ8CKdu6Edig+SYEfwfHAj2L/TAcchHsANgboSAfwWM91ENZWCGJsF/2wQYGOfB1E2E+d00raOjPRni1fBZMzraUwwHYW4DAKFzvpM='],
    ['120', 150, 325, 72, 35, 'eNpjYBiawGPmzJktQNp95uq7d3fvbFNgYBCtnH33/v87K4uhSnT/g8AlBpn/UPCdgfU9jL0AouY8mPOLYT5M/L+DHJz5E6yEEcL5C1ULAhvq4cx/Aihq+uESD+7Dmf8NwAZB7PjNIHUPJv4NbALETQFgNcwVa8FqgEYqmaTkwRQGMIgj1ADl3sMcx8DADlXyC+obmBoQB6aGGx4ADAzrkdXsB6lhdKtcvXsvyBV/QG4CCtcjq1kPUuMH98sXIP4KFI4HhRWSml+M8LD9fwGqxh/ud4ia3xyIMCkAhs8XLGr+6SGFP9APn9HVgDwJterf2x0OyGockNWATVCA+xNmVwC6mguIsID5KwFdzUMo/z4kDEExWYCu5t/p3Xd3z5yuDGJOL6/+j80cLCCACDUOSPGFDP4hgvy/AEwN0AN/bRHij+zgzB/w3ANMNAuZ4Zr/GLDALP+TgMhiao7A9OgW4paWlpbqAgx+RrM5996eXhEsMESLDAYASlsUXA=='],
    ['150', 194, 246, 72, 35, 'eNpjYBiSgNG0fGZ5iQADc+bMmTNXr5w53YGBgXXOvXfv7t7e1QJVsv8/CFyE0kDwR4D1PYx9CayGHcL5wfUfDgri4czfYDWcUI4cQk3CfQRbAKSGDWqBPlz4r8B7hBoFsHsgAn/hat5MZACZ8+YsWMIBbJl61xqYml8pLkogw/eDHM7A/B6uBgiAnL/2QIEDUD5QzXcIhVBzH6rmEULNF2xq5IEC/3bv3j2jzIDhPETNfHQ1/IgwAfkLm5o/CDX/N/2HqKlHV8ONUPMbh5pfLP9RAFY1DD7vgICAGjAQisOlBhTvUCYnkpp+HGr8oGq+Adnn0dT8ZLAEBuDuezD3/GuvnPsfTc1vtv9YAXKc/tPDrsYApuY8cvpBAf8EYGqAnvzGjpBo7Iczv8Kzj/T/fwkMVtAU+rqJgRWWoF8aIPKYECjZMoV3rVo13QnEZ3LrXDWjo82JYagCAKddEkQ='],
    ['180', 261, 186, 73, 36, 'eNrVVD1PAkEQnUNR8dDADzAcMUY71CNaipWxUoOxFUNEO+guVlobE/wHkNiYqMHOEhILK6OdsZHYWRgoRMADXGf2bveOjz/gFMPbnZc3X3sA/GcLBtAp0R3D2A4DhweGYezHw3bce12pVNk9eM4Yt98HgLGqhZkZ4JxR6/SsiHv2A+MCsg4nKfZJy8rA17CErMGFNqxDfcIJJBw+y3MhO8mJTMbqTjLW4kKeo6syqU6i+0gdEs4U0V3oy0Qqie7pbo8UUBdJTZXaAPDhT1twqLt6CN08gJ8qKlJ/AGlREdkxBVDB1JR1hDWqKANAHZqCM0IBlQ+RO8jxxLDiFtrFQywn27mlUjat8UkhLwn5XC0jv4b3oT6hsiS9DxIaIqGIM7yYXVGXEJWXoj0m9TWceYNaSwwQahZIwRpevmgJRXqF3mjviDFRW7Vm5HULySfxEo/S5kso1FkNzlR7W3NZ2+9g0701t+WfHHwuSOluTkN18Ld72J2s6zU72eUTgSlcZ0ySWhoUWPcnQjb3eKfB7A1/t69JvFg6pf18Xm71f5bTur4osGchGPjX/zF/uzcp2w=='],
    ['210', 324, 137, 71, 36, 'eNpjYBg2QElJSQDBE5tz/////29PT2Fgqdy9e/cOAQZmsMj/f7cnQ5X4/YeCf+fA1G8GTpjI/+8QJXL/0cAXDgT7IVgJM7qS/4VIbAewGn10JT/tEeyvEKv6//+/i6JmMojYOb0XRAVA1AiBPCjyHiiwkEEbZswGiDO/IYcFyCNfGBjiocaAfLMeSBcgKWEBGWPAwAIyxh8iB/LbD6hs5apVq8HB8pmBAWTLcqhL84H0BLASboRTFcCh8Lsf4lI2kJFgJWwIJR8hxkxDMqYBrOY8XMlvSGB+90cYA4kGebiSfwYQY4qgxsTDPMUEkv275+7d28sEoMbwQYxhhRtjjwhsKK/gPpoxII1/4UpAvB+8QCIB2TUg532DpzSQ1gnvwY5nPI9sDDDx3dlz9/QSCO8nyA9/d+1+j+IaWKKC8CYiRX4AetIqgBjDh6ILJWxAPgEltIL1iOASQAviv0ABoJ8/M7+HK3FApAYwuAlUwrT+31YG5nVQFduhnmU0cXExMjFSUoQmRohYeFlpiOEQLTIASUsUpA=='],
    ['240', 398, 111, 81, 36, 'eNrdVD1PAkEQnQMUlRAvmthqoNFGDX9ACioTtTDGwkJjYUsspLCRP2DAwk6DNYnRmNBoDFY2FvwAPdGY2GiEGDSA3K2zsx93HP+AV+ztvnl5O7M7ewB9hrFEzOxlx9cy63urCb0O7VcZwiqJ1XmNMScLMEMs4krqluSadbhpWMyTcKBo9iZ0aU20cTUkpk1Y0TS7JN2kS7xoHcsPuzQjnVH1EgNy1oILl/4mYeDU+rKsJ8yf1SFQU4YRHOzMziFfTHnOgRRgVHSyZSGY04YSETLk270XlOEd8jWfIaVmcl0jRBmi4R/yUddwsepYFtXT4rv9wgKOWV7yGUZ5QFzYJutCEwwaC9xVGNZJF+3W4W6jyjCP4bLKMNitY1uUrG2WxSVFdIa+jZ3rG/JdlremDQc5/flQLBaP06wnCY9hWtaGqPiEyjCpDBtCN+LTObJQEc7h7EgIL3zClgnT/DsPqvFsi6PKnGeluafR8rRNzjX4wdM34hsU8x6tCW4nM7ePeJUdKkGi7nsAvLHVqWY9jd0G36U0hc7AlnqFWW9BHGHVy3ZJtlrw9nEXYOJEBD629YuPEXpffTyVSiXMfvvB/QOdvXFy'],
    ['270', 488, 95, 78, 36, 'eNpjYBgegNE0raIs1QjIUDYOBYJgYxDbJGPVyo62YAGYqqj7/8HgZub5/zBw3XQ/lPW3EKKK6z9+8BOiLJ+Asv8Qa+cTUmYAVuZPSJkDWBlz5cz2sPJekMCf3SDwHir9L1k5F0QHIAfKe7gAzPhvDAxM7+GmQQEoABTArHqosk9QUZgyRkFBYbP3MGXMMEs/Qv0H8QLbXpg4RJksiJUJxB+gyhxQ7AACMH89KEhZgcQDFGWIGPoHNhzEuoipDG7l/x8grh5IvQGGMkaEnQtB3PPgoIApg/uUCaTgVXt5eXkyiMsN4l5AUZYA9j8oscATFSQhOMCVrYeZBlL2CxEZ9yFuZIWGG9xSFpCTHQUFBY0NgTxOiJ1gZb8UGMXgUc+K8MJzaCACxdnBAfT+PzZl/xVYYcmVHT29IStz4AGRG2GBjJx6UUzjAyU6AVgwIecFxvdIAlxQwxgY8uAx2AAJA6t778DgzU4HBsae0y3QkHFfA1Z0MpBQLhc2NhYUYBguAABtwUEl'],
    ['300', 573, 87, 82, 36, 'eNpjYBg5gFFJCYnHFL7m3rs3p2YkAtnmc97/////zZkdBgwM7vv+g8DbZQIQdRz3/0NBAYMNjPn/C4MtnP0UorAeLvCV6T2c/YfhPJz9D2Ik3MD/v9j/I4AIEtsBTeFfLiRJDSR2AlhhLEJAGkTc3g22VBOJXQBxpJBpsLGxB0zhdwYGVpjCX1B2A3KQAV3wjxso+BHIBklKgr0OcRmyQpCH4QrfQ038BGTvR1bo3rUKFLi/QZ55AFXoBdW0H+4ZBgaYZ79zQhWCrPNGUgj1DIM9LDY4oZLoChvQFH7lQlJojUUhDyxmQJ75AFWoDVW4Hkkh01pI7PzlRnKjJlThfLTgEYEFzwOodZpQ9nr0AAdJ8iAp1IKyzyMFDwgwg8JODxLIjO+hvgbGDAsiUYjPWrVq1WqwK0EK/7Wlz/sPVfhvRed+uEImRDL7r4uUtLzRkxlSYv3LiSRpiZ5wORD8n6xImliQFArAfQHLUAhnfAV7HQJ+QPwLz3l/Cxg0oTnq3w4FBnFY7voLCx2zzr13ds0oCwZZwGhaPnPmzDYDcO43DU0vL08xEhh25RoAHueElA=='],
    ['330', 660, 81, 80, 36, 'eNpjYBhOgFHZxcUIwlQJS29LdYIwMzo6OspSDGCKss7+B4F/2xWY17wHM///dmBgvw9h/v+3GKJO9z8M/FwPZ35j6Iez/0NMREgigX8C7xGcCWB1+7Gp+++MxN4AVlePVV0ahjqOs6d3r9x9DiSwrbw8rLx8NojZDiJ2pEYi1EF9DXKPAwPcJa1A/BfKRlYHFhCAMOcDmSWg0AGy+1HUMSqZgzwJZjN5guwKBYUTkJePpI5pLjT8gOwaaHioAPEPIN8fSR03PHAZOGDhx4JFnTxCHS+U+Rumzh6LOqA4F5T5F6ZOH0kdTBLoPyZY7Isg2TsB5t3MmTPnQP3LnF7eDfPHdzT3wcMPygSFmRvEvZjqQIGrAGHmQ+MXZF48kD6ApEwUFG4FYKYIyI1tIM8oMDCdh6urRUp17//fhTJbwL4+8x6eDtiwJqv/TejpihO7ugD09MyBXZ0Cev6Ah+z//3/2wZnfGaQR2QviU7F1UFUtAowREJWvWoEp0WM12Opb02EZmEEkvbw8NBjCVjY2DjGEpTdjYyOBYVWgMQAAvvdsBA=='],
    ['8', 1193, 77, 46, 47, 'eNpjYBggwOzWOXP2zpkz24KQBJmq3/+HgZsOcNH9/5HAbwWoMM9/FPAUKmyPKvzPACIcjyr8/wBEuB5N+BNEuB9N+CtEeD6a8Hdk4VYjJUZzMOsHkvBPhHk/kKz8gc5kyMeuGuzuPyAW430Q8xeyL2+Ul1eu/Y8kLI/mwB9YgwrmHU404QcQYV7sQZWPJnwBIrwfu9n3ocF/9y4kSn9DhMHsv05AFgtEHEn4G1LQgyOZEUk4Hl34O1L8IQn/RnIUkvD/bS4urlX/MYSRgALCJcjAANk7CABJneexq0ZPVf8EwMKyaMLQSGNCM+URNCWzzkESfLNcAJF3wrtW7d69e2V7quFAZV8GAEf/BUA='],
    ['7', 1321, 87, 47, 46, 'eNpjYBggwBwaGlZenlZeHgpiJMOE+/6jgD8BEGH9/2igASzMii783wAsno8u/AsszIKh/CNYXB6HMfXowl8grrG6/+7//3/3EeIBKF4TZIyDCH9F9/R9ZNMRoB8ifABNOB4i/BlNWA8i/BNNmAcaYgKowmz/sdrJCHVKAZrweYjwBDTD10OEL2J3Ibo/ZZEDHQE4IML/FNBSAtSFDthdiO6U/didUo89sKAu/I4mLIfdhVwQ4b8CWB2OFs3w1LcAzRRoGD5EE+aHCD9CE2aECD9GTyvcyCkOCYjv/f//7RGGgQYAHLRNAw=='],
    ['6', 1444, 105, 45, 47, 'eNpjYBgIoFreufrMmV17dpYaIgQj7/+Hg3/HoIKM5/8jgz8CEOF+FNH/vyCivKii/z9BhN+jCReARfn+YzUDXXECsuK3Z0Dg3Ls3ECMYwC7+oYDmO7Az/mF4Gqz4AQM2xf8FsCr+5WxsKIipGGz8nXvv3kxBVowA3xiwevAzdg8uwKr4H3bFn7Aq/m8AjioI+82Kjo65YNYXsGJ5sHHgMJIDCzsgFG8Aq9iPpvgvmMmDUAxxxgOEXyGK+cEqAuD6kE3+/2Z6eXkNkjMw3JyA1YPfsCYkiCUQhyIBiMls6IohkcmFJjoBEqLsqDY2wKLWrAsWi/9uTUdOUcKh4eXl5amGDAMEAGLn3mE='],
    ['5', 1557, 150, 44, 47, 'eNpjYKAzYNtz5vRuINhzBgjuPYeK9v9HAQkQ0fuoog/Bgoyogv+/YBX9DhZlJkr0K1bRg0jm/u5oS0tLq+joKGVAEt2A5jWIaANW0QVookxIPkIAiBv+nSwNKwsxNjYWYMDmt98CSCYgwEWsvviBVfQf1jD7rwAWXo8m6gAWlUCLjACoP4yhIA9JLQJwgkUNKBDlRhdlBHpfuB5J1Pvdu7fv3v97dxbZvSzofgO7l4sEUQ6soYMekn+xpt8v0OjsRg6033BPMHrseQeOhtfTnAVQfCtkbGwkwDAgAABMXri4'],
    ['4', 1647, 223, 48, 47, 'eNpjYBh4wKSkxMCgiC4qfu4/GFxFFWY8/x8KDFDEZWDC/xegiO+Hiz9AFuaEC///iCzej12c5T92cTvs4kz3sYvLIAn//4Tup78mYOozXJwLovASI5r6eoi4AyOq+czvwfzvDGjierBwgYh/gNkKceRfAaj4A9SgucyAJi4P5v0zQBevh9oKE/8CFYd46qezkpImzCIw+I8OLkHCDEMcooEZQ/x/Anb10Jh/jyF+ACw+H4d6GQxxB4hDY9BM+g6PACXT8oyOjjaoiRPQky47WPiPALo4avgggfcY6RApCD9giseDxDdgirMCo/SPArYs5pJqMKB5HADvj6dR'],
    ['3', 1701, 317, 44, 47, 'eNpjYKA/YIpYtWr1mdOrpjsixMRmv/8PA6cKoYLMCDEg+OcAEdX7jwIeQUTrUUV/QETXo4r+xSr6DyIajyr6XwAsyroPmygDg6CgoLGxkaCgLYooDLCDRQ3QRFmxirJhFZVBE9XYc+b0njPv0Wy7j+E3IGDBDAcg4EQS/QoX5UIS/Y7mJHRzGZFs++8AF5Y49+7du7sQ0QQ0X8iCRRuwhs4ErOGwAKvoBjRRbiQTWCs6IGDWfSTR+WixCRZl+o9NlAVdtAGraAJWEwyw2fYb6s/7KKIbYcm6ByH2ugXhKZGwyj13797ZWWo4AJmSAQDekZtm'],
    ['2', 1658, 428, 44, 47, 'eNpjYBgkgDlz7/v/QPD2dqshXDALLAQFx6CCuv9RQAFE9Dyq6CewICOq4P8fWEV/YzXhD0TUDlX0H0SUqfvs7d1AsPcusigC9GMVlccqyodV1B5VVEjFNS0treM+2DoBiDd6UZ0GEfX7j0WU6T82X7BjFeXAGjqcaKLfsaq9iCT6Dxg8O2cCwTQBJNs2onkTojYAq6gCCaINEA6jkgKy6L93/9+9ewdiNGB170+wKBea6H8HrKINWEUXYDMXopYFXdQAbN16bGmSgbly9917///evXv3zu6zd3YY0D0DAgBGGb1B'],
    ['1', 1590, 536, 32, 45, 'eNpjYKABYFQOn717VyGUx7rm/X8Q+OcA4c//DwVfwVxmGPf/PwGwcjj/P1gDC4KfANZwHo0v8R6Vz8Dk4r4fmQ8EnGB+A5zPgsZnAvMn4OQzoKknxGfEaj6Cz0zAPeh8Vqz8BSTy0fVPwKmeBSt/A+7weY8a3gzrQXwFBF8XyP2FnER63p4uoEHSAwCD29gI'],
    ['0', 1470, 556, 45, 48, 'eNpjYBgIIBw++wwInG5zQgh63v8PB/+WQgWZzv9HBr8FwKKM91FE//+EKK5HFf3/GSzKjSb6vwAsfB5N9BdYlAdd8QGw8H400X9gUS4w+0doiLFxPpj5ACy8HsT8g9AHUcwJVrEAoe8jWLgfbASC+V8BxOQAMxsQzE/YFQtgVfwAoeIngglxBgfCGcQqxjB5PpozkEMDQ/F6NMV/kSIFSfEBRKT8QFjyB0lxAYJ5AM1kxvfoip87CQoKgRX8v4A1uv9hj+4HpCjegHAoEoA4nxndCHC8MrC+RxUOgKRcxlpkwT8GsDzBlLkHouFke6oTahYKS0sLYhgwAAAwAepm'],
    ['1', 58, 452, 25, 35, 'eNpjYKAcCIUlQVle997///9LAMzW+w8CP8BsNjD7/wUwpx7M/gdms0IkHkA4axESDAyM2nAJIPBHSDAwI0vYkyPxH8ZmArI/wjjyQI4AzHYg+xOyDgcko75ik2BENooL5nMQ0P7/DBFYTAZUCHEAE7Nhrg=='],
    ['1/2', 75, 528, 63, 35, 'eNpjYBjkQK1i9tk3BRA2SyADg0jGmjNndrUZQKXz/4MARN73/0XGdf8h4DlEWh/M+ScAYtv//x9wHir9/ytYmg3C+Qxi8wIF7WHS/zcwQLWAgAFUqRJc+h/E+PkI7ff//z/ADpf/CJE3jXgP1Q505zcGpvDS0PRakLwC1PlsUO08////ZUA4+TPM9/IQ7UxAygEswKgBcxAYvIeo7QdazsDguefMPYSDQIAPolYP7N/9cNfBbGc4D1bLCfZPPrrjwa4CamcEWtLAwA2X/s2Aqr0erOM9TPqvAqrtcv///4R45N+uNWdOLxOAa78P0s4OsQMeSwgAsj0AZPkCiPYLaCkDKPMdFANAJzCDLF5irCgoiJAG2d4gB3GuPzzeFiNr/8ECsgKqHQLglvCCtAPD9SE8Ff1HCXlgaH7hAkUqA9jxUPAJJs0K8nX+/x8gNragY101mYEhajKYLXkfKn0DRx4QBAIhY2MBhkEPAJTpbqo='],
    ['0', 145, 583, 33, 35, 'eNpjYKAJMM3oWrVqebIAlMv6/j8ELIXwmf7DwHeIQD1c4AGYzw3n/zcAC5yH87+A+XxA1s/wLpC5AWABEJ+BgQ1IfQPz9YEsBwYGeyBVALPyE4T6DlcAdB8/TAEzkPEBYtAPsAJ/IIsBomACiM8CZHyE2wQ1QQGiYAOSFSAFv+EmKEDUbYCZADSbE0XBn1X7QN5aAOKzIbwNsSIeIQB3JBR8BivgRdPAoAPnQwOfyX3N3Xv/X+8spk1MMwAAVAHU6g=='],
    ['150', 1802, 459, 72, 36, 'eNpjYBiigNE0o00ASKm4gIAzkMmg2jlz9+4VpQpQFaxr7v////8RAzuIAoFfDAx9UOa/RRA1+WDeT4b5/2GggRvO/CsAtug9RIcIXPz/4/0IdgJIDTOUU/0fK9iAZA4y2IrEPgB2jx+6kuOMYOotWPMDiM8j18Klt7m6uAD9C5L9ysCKUMPAwARXAw2P+xCH3EdSw3Aepub1zI6OZAi/gYFhPbKa9SjueQE2oACLGiTvTXiPQ81qhJrf0MCbj65mKVoIANX0o6uZEIOqpgCi5gKymgIG4bC0tAq4Fxsgag6gqgEDXrjDIe5BUdMAYcrB1DyExCSKmgnMnTNnzpwFD4J/K9f9R3fzofVY0wZczf7/OMEGjPjCBAUwNSAPnEGI/7gPZ/6D5QwGnf///wjUwtN5gARc0WZEDjPrCGBgEJkD8tSdaQ7AFBU+a/fdu6faDLHkRiUlAYZhAQAdDT60'],
    ['100', 1779, 525, 74, 36, 'eNpjYBjSgDksEEQJh2V0tKUagJiMpp2zdk9Pc4KpYF1z7///fwUMjDX/IeCWAgP7fSj7hQBE0X4w7xuDzH8YuMgwH84+CDEIwvnD0A+X+MH+H8EGK+KEcP4x3IdL/JNDKPoHVsQG5SkiJP77I7EhjoJa4wgm34JJOxDxF2I02LMMjOE9cEWLGHRgiv4qMIANVIAGAuN7IMfhPdhsVpgioIu5EdYBwXmEImaQBCg0vjMwcGFVBPQKSNE/HnDAQTwOV7QfoYgJpIgbl6JAiAgjSBEnLkXFUBGggX9wKpqGpIgdoogdOQjAipZD4wCo6DeyIhTfgRT9BbKB1E9QYH1lYODAsG45xGyQ/A9QOPxkYJDFrui6Cygmv4G8+H9a2n4MRSsREf8Z5DCUpAJz0wyEogsM6+Hs3wzIJgUjFAUw6MHZj+GKgEn6nwBc91VgupgHtewEPJhAGr8zSELEXyWDhUzT0tJSFJHzHWP17gQGBtHZ5/6/KiGcS4UYhhUAAK9JGII='],
    ['50', 1735, 580, 57, 36, 'eNpjYBjUgMnYJDTEAM5lmb179+6zu/feXczAILbvPwj83QGV5voPA18Y/ODsBrAcK5z//4A/gu0AlpyPENBHMH+B5TgRAosQzP8P0DQe5EWSVIBr/HN61aqVAQz7gcyfRtYgkU9wjV8hruYGMn8zMMijalxibGwkwADWCPTAeRSNYPDKAKTxO0Q/RCPC//8MQDoSIPrRNP7/zQckviFrZEM4/ct/iEaEjbIIyfcQjbxwjQxie98j+ft/AQPDfbhGCBCDyX2HajRAkpSHSU5gYHwPjjcwEDYJDQ3rhZtapALyxv8AkBTj+v/YwDf0eEQGCSA5HgT/L5IcJBIQhv7TRMj9EwDJMSN8WMCNkIOkHEaYK/8VMLCdhzK3CcDSbuTeO7tOTw8GsVUyZnTMbDMcjFkMAMGHzBY=']
];
const GRANDS = 21, PETITS = [1, 0.5, 0, 1, 0.5, 0];

const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* Le point le plus proche sur une ligne : distance signee (positive vers le centre) et place 0..1. */
function pres(P, L, x, y, centre) {
    let d = Infinity, p = 0, s = 1;
    for (let i = 0; i + 1 < P.length; i++) {
        const a = P[i], b = P[i + 1], vx = b[0] - a[0], vy = b[1] - a[1], u = borne(((x - a[0]) * vx + (y - a[1]) * vy) / Math.max(vx * vx + vy * vy, 1e-6), 0, 1), e = Math.hypot(x - a[0] - vx * u, y - a[1] - vy * u);
        if (e >= d) continue;
        d = e; p = L[i] + (L[i + 1] - L[i]) * u;
        if (centre) s = (vx * (y - a[1]) - vy * (x - a[0])) * (vx * (centre[1] - a[1]) - vy * (centre[0] - a[0])) < 0 ? -1 : 1;
    }
    return [d * s, p];
}
/* La ligne arrondie entre les points mesures. */
function courbe(P) {
    const Q = [P[0].map((v, k) => 2 * v - P[1][k])].concat(P, [P[P.length - 1].map((v, k) => 2 * v - P[P.length - 2][k])]), o = [];
    for (let i = 1; i < Q.length - 2; i++) for (let n = 0; n < 5; n++) {
        const t = n / 5;
        o.push([0, 1].map(k => 0.5 * (2 * Q[i][k] + (Q[i + 1][k] - Q[i - 1][k]) * t + (2 * Q[i - 1][k] - 5 * Q[i][k] + 4 * Q[i + 1][k] - Q[i + 2][k]) * t * t + (3 * Q[i][k] - Q[i - 1][k] - 3 * Q[i + 1][k] + Q[i + 2][k]) * t * t * t)));
    }
    return o.concat([P[P.length - 1]]);
}
const memoire = {};
const garder = (cle, faire) => memoire[cle] || (memoire[cle] = faire());
/* Force et place de chaque point d'une jauge : calculees une fois, la couleur seule change. */
const carteJauge = i => garder('j' + i, () => {
    const { rect: r, centre, pts } = LIGNES[i], P = courbe(pts), L = [0]; for (let k = 1; k < P.length; k++) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
    const T = L[L.length - 1], N = L.map(v => v / T), force = new Float32Array(r.w * r.h), place = new Uint8Array(r.w * r.h);
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
        const [d, p] = pres(P, N, r.x + x + 0.5, r.y + y + 0.5, centre);
        const a = d < 0 ? 1 - lisse(DEHORS - 2, DEHORS, -d) : d < PLEIN ? 1 - 0.45 * lisse(0, PLEIN, d) : 0.55 * (1 - lisse(PLEIN, PLEIN + HALO, d));
        // Aux deux bouts, la lueur s'eteint avant les zones de BMW.
        force[y * r.w + x] = a * lisse(0, 0.05, p) * (1 - lisse(0.97, 1, p)); place[y * r.w + x] = Math.round(p * 255);
    }
    return { force, place };
});
/* La forme d'un nombre, un peu elargie, puis sa lueur. */
const carteNombre = i => garder('n' + i, () => {
    const [, , , w, h, z] = FORMES[i], b = zlib.inflateSync(Buffer.from(z, 'base64')), m = new Float32Array(w * h), n = w * h;
    for (let k = 0; k < n; k++) m[k] = (k % 2 ? b[k >> 1] & 15 : b[k >> 1] >> 4) / 15;
    const lu = (t, x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : t[y * w + x]);
    const passe = (t, f) => { const s = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s[y * w + x] = f(t, x, y); return s; };
    const large = passe(m, (t, x, y) => Math.max(lu(t, x, y), 0.6 * Math.max(lu(t, x - 1, y), lu(t, x + 1, y), lu(t, x, y - 1), lu(t, x, y + 1))));
    let flou = m; for (let k = 0; k < 3; k++) flou = passe(passe(flou, (t, x, y) => (lu(t, x - 1, y) + lu(t, x, y) + lu(t, x + 1, y)) / 3), (t, x, y) => (lu(t, x, y - 1) + lu(t, x, y) + lu(t, x, y + 1)) / 3);
    return large.map((v, k) => Math.max(0.94 * v, 0.5 * Math.min(1, flou[k] * 1.3)));
});
const place = i => garder('p' + i, () => {
    if (i >= GRANDS) return PETITS[i - GRANDS];
    const f = FORMES[i], x = f[1] + f[3] / 2, y = f[2] + f[4] / 2, P = bande.LIGNES[POUR][x < 960 ? 0 : 1].pts;
    return pres(P, P.map(q => q[2]), x, y)[1];
});
/* Le meme calage que la bande : decalage et taille, autour du milieu de l'ecran (0.26.3). */
const glisser = (r, cset) => {
    const k = cset.scale || 1, ou = (v, l, m, d) => m + (v + l / 2 - m) * k + d - l / 2;
    return { x: borne(Math.round(ou(r.x, r.w, 960, cset.offsetX)), 0, 1920 - r.w), y: borne(Math.round(ou(r.y, r.h, 360, cset.offsetY)), 0, 720 - r.h), w: r.w, h: r.h };
};
/* Une seule table pour les vingt-neuf dessins d'un meme changement de couleur. */
let lutCle = null, lut256 = null;
const lutDe = cset => { const c = couleurs.cleCouleurs(cset); if (c !== lutCle) { lut256 = couleurs.makeLUT(couleurs.stopsFor(cset)); lutCle = c; } return lut256; };

const rectJauge = (cset, i) => glisser(LIGNES[i].rect, cset);
function pixelsJauge(cset, i) {
    const c = carteJauge(i), lut = lutDe(cset), k = bande.parametres(cset).intensite, o = Buffer.alloc(c.force.length * 4);
    for (let n = 0; n < c.force.length; n++) { const a = c.force[n] * k; if (a < 0.004) continue; const q = lut[c.place[n]]; for (let j = 0; j < 3; j++) o[n * 4 + j] = q[j]; o[n * 4 + 3] = Math.round(255 * Math.min(1, a)); }
    return o;
}
const rectNombre = (cset, i) => glisser({ x: FORMES[i][1], y: FORMES[i][2], w: FORMES[i][3], h: FORMES[i][4] }, cset);
/* Toujours assez clair pour etre lu : bande.teinte. */
const couleurNombre = (lut, i) => bande.teinte(lut, place(i), 1).map(v => Math.round(255 * v));
function pixelsNombre(cset, i) {
    const m = carteNombre(i), c = couleurNombre(lutDe(cset), i), o = Buffer.alloc(m.length * 4);
    for (let n = 0; n < m.length; n++) { if (m[n] < 0.004) continue; for (let j = 0; j < 3; j++) o[n * 4 + j] = c[j]; o[n * 4 + 3] = Math.round(255 * m[n]); }
    return o;
}
/* Le service accepte 16 images et 64 calques par application : les nombres voisins partagent un
 * rectangle, et tous les rectangles d'une option une seule image, la planche. */
const GROUPES = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9, 10, 11], [12, 13], [14, 15], [16, 17], [18], [19, 20], [21, 22], [23], [24, 25], [26]];
const boites = GROUPES.map(g => { const F = g.map(i => FORMES[i]), x = Math.min(...F.map(f => f[1])), y = Math.min(...F.map(f => f[2])); return { x, y, w: Math.max(...F.map(f => f[1] + f[3])) - x, h: Math.max(...F.map(f => f[2] + f[4])) - y }; });
const rectGroupe = (cset, n) => glisser(boites[n], cset);
function pixelsGroupe(cset, n) {
    const b = boites[n], o = Buffer.alloc(b.w * b.h * 4);
    for (const i of GROUPES[n]) {
        const [, x, y, w, h] = FORMES[i], p = pixelsNombre(cset, i);
        // Deux lueurs qui se touchent : la plus forte gagne.
        for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { const s = (v * w + u) * 4, d = ((v + y - b.y) * b.w + u + x - b.x) * 4; if (p[s + 3] > o[d + 3]) p.copy(o, d, s, s + 4); }
    }
    return o;
}
/* Range les rectangles les uns sous les autres, deux points vides entre eux. */
const JAUGES = { n: LIGNES.length, rect: rectJauge, pixels: pixelsJauge }, NOMBRES = { n: GROUPES.length, rect: rectGroupe, pixels: pixelsGroupe };
for (const q of [JAUGES, NOMBRES]) {
    const t = q === JAUGES ? LIGNES.map(l => l.rect) : boites, large = 360; let x = 0, y = 0, haut = 0;
    q.places = t.map(r => { if (x + r.w > large) { x = 0; y += haut + 2; haut = 0; } const p = { x, y, w: r.w, h: r.h }; x += r.w + 2; haut = Math.max(haut, r.h); return p; });
    q.w = large; q.h = y + haut;
}
function planche(q, cset) {
    const o = Buffer.alloc(q.w * q.h * 4);
    q.places.forEach((p, i) => { const s = q.pixels(cset, i); for (let y = 0; y < p.h; y++) s.copy(o, ((y + p.y) * q.w + p.x) * 4, y * p.w * 4, (y + 1) * p.w * 4); });
    return o;
}
module.exports = { JAUGES, NOMBRES, GROUPES, planche, rectGroupe, POUR, LIGNES, FORMES, GRANDS, place, rectJauge, pixelsJauge, rectNombre, pixelsNombre, couleurNombre };
