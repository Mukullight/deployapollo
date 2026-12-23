Change the title to


 Fine tuning model for Ai safety 


Fine-tune an open-source model to be a great monitor: Fine-tune a model on our large dataset of coding agent failures with high-quality labels. Compare techniques, measure how well they generalise to held-out data, and compare against prompted monitors on accuracy, cost and latency.








the inital scope of the project is to compare the effects of fine tuning a model vs prompted monitors to insitally design the experiment I took the watcher project from apollo as the example. It provides the rightful privileage escalation protocols and structure blocked and the allowed protcolos they usually integrate the following monitor across all the calls that are happening within an organization and use the protcols to decide which of the following might need human review 

as more and more ai agents are getting increasingly getting integrated into the real world systems ai safety becomes prominenet and this should be approched from various different stand points. 

I wanted to replicate the experiments across a much smaller scale on a 2 T4 GPUS each with aram of 8gb and hosting models such as Qwen 0.5 1.5 3b etc and smolm3 of 1.7 billion parameters 



Remove the following content from the documentataion 



Read this before any number.
This is my own project, not Apollo Research's, and they have not endorsed it. It is one run with one seed of a 0.5B model, tested on 400 actions. The labels come from a public dataset where two labelling models agreed or an adjudicator decided; I have not checked them by hand. Apollo's figures appear only for scale, and they come from a different monitor on a different test







Although it appesr to be of live but unfortunately we were not able to connect the backend live at all moments of time due to the Gpu restrictions the current results visible in the dashboards are of previoius runs that have happened the live vercel app renders froms the json files of the detailed results of the experiment 

if you are looking to try and relicate the experiments yourself 

Please add your own api key from the kaggle and change the environment varaibles etc and start the experiment uyouself 

