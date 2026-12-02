# Active fires, without the red console errors

Active fires on, California view. Desktop is 1440x900. Phone is 390x844.
The picture is the same on purpose: the fix removes a request that can only
fail. What changes is the browser console.

|                              | Before | After |
| ---------------------------- | ------ | ----- |
| Red console errors per load  | 8      | 0     |
| Failed thermal tile requests | 4      | 0     |

|         | Before             | After             |
| ------- | ------------------ | ----------------- |
| Desktop | before-desktop.png | after-desktop.png |
| Phone   | before-phone.png   | after-phone.png   |
