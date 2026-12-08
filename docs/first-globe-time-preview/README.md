# First globe time

Desktop is 1440x900. Phone is 390x844. Both are the production preview after
the loading curtain has hidden, with the welcome card already dismissed. The
picture did not change. This round adds the timer `npm run loop:phone`. It
does not change the globe.

|        | Desktop             | Phone              |
| ------ | ------------------- | ------------------ |
| Before | before-1440x900.jpg | before-390x844.jpg |
| After  | after-1440x900.jpg  | after-390x844.jpg  |

Before and after are the same first view: Greenery for November 2026, curtain
gone. Seven cold phone loads, 4x CPU, Fast 4G, median 1.7s. The tree from
before pull request 1364 was 1.6s on that timer. The asset one live load
called 2.7s (`index-U05uSSNn.js`) was 1.7s across seven loads.
